// A direct negative is already a comparison. Its optional upgrade runs only
// after the child's supervisor has received a bounded copy of that result.
import {historySeconds, stoppedHistory, unavailableAlternative} from './replay-judge.mjs';

export function superviseReplayChild({rest,startChild,answer,itemSeconds,callSeconds,expired,cpuOf,onHistory}) {
  return new Promise(resolve => {
    const child=startChild();
    let current=null, baseCpu=0, start=0, history=null, ended=false, lastCpu=0, stageCpu=0, stageTime=0, alternative=null;
    const finish=(reason,totals={})=>{
      if (ended) return;
      ended=true;
      clearInterval(watch);
      if (current!==null) {
        const line=alternative ? unavailableAlternative(alternative,reason) : history ? stoppedHistory(history,reason) : {result:'cannot be replayed',why:reason};
        answer(current,{...line,cpuSeconds:Math.round(Math.max(0,lastCpu-baseCpu)*100)/100});
      }
      try {child.kill('SIGKILL');} catch {}
      resolve({cpuSeconds:lastCpu,...totals});
    };
    const watch=setInterval(()=>{
      const c=cpuOf(child.pid);
      if(c!==null) lastCpu=c;
      if(expired(lastCpu,Boolean(history))) return finish(`the call passed its bound of ${callSeconds} s during the item`);
      if(current===null) return;
      const allowance=history ? historySeconds(itemSeconds,history.historyReplay.earlierDraws) : itemSeconds;
      const label=history ? 'the history attempt' : 'the item';
      if(c!==null && c-(history?stageCpu:baseCpu)>allowance)
        return finish(`${label} passed its bound of ${allowance} s of CPU${history?'':' (--item-seconds)'}`);
      if((Date.now()-(history?stageTime:start))/1000>3*allowance)
        return finish(`${label} passed its wall guard of ${3*allowance} s`);
    },250);
    child.on('message',m=>{
      if(ended || !m) return;
      if(Object.hasOwn(m,'start')) {
        if(current!==null) return finish('no item line before the next item started');
        current=m.start; baseCpu=cpuOf(child.pid) ?? 0; start=Date.now(); history=null; return;
      }
      if(m.alternative===current && current!==null && m.line?.retirement?.unavailable) {
        alternative=m.line; history=null; return;
      }
      if(m.history===current && current!==null && m.line?.result==='does not repeat' && m.line?.historyReplay?.attempted) {
        history=m.line; stageCpu=cpuOf(child.pid) ?? lastCpu; stageTime=Date.now(); onHistory?.(current,history); return;
      }
      if(Object.hasOwn(m,'item') && m.item===current && m.line) {
        const line=m.line.result==='cannot be replayed' && alternative ? unavailableAlternative(alternative,m.line.why)
          : history && m.line.result==='cannot be replayed' ? stoppedHistory(history,m.line.why) : m.line;
        answer(current,line); current=null; history=null; alternative=null; return;
      }
      if(m.done) finish('the worker finished with no item line',{readingSeconds:m.readingSeconds ?? 0,cpuSeconds:m.cpuSeconds ?? lastCpu});
    });
    child.on('error',e=>finish('the replay worker failed: '+e.message));
    child.on('exit',(code,signal)=>finish(`the replay's process exited (${signal ?? 'code '+code}) during the item`));
    child.send({items:rest});
  });
}
