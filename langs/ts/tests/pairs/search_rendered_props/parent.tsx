// An icon picked by its kind, one of 42 texts: each kind its path and view box. The planted change gives one kind
// ('view-source', the last) another view box: a prop value the draws of a 42-way union may miss, so only a search of the rendered
// unit's props reaches it (the input search skipped a rendered unit before)
type Kind =
  | 'add'
  | 'cancel'
  | 'clear'
  | 'close'
  | 'collapsed'
  | 'copy'
  | 'delete'
  | 'down'
  | 'editor'
  | 'expanded'
  | 'export'
  | 'filter'
  | 'find'
  | 'import'
  | 'log'
  | 'more'
  | 'next'
  | 'parse'
  | 'previous'
  | 'record'
  | 'reload'
  | 'save'
  | 'search'
  | 'settings'
  | 'left-close'
  | 'left-open'
  | 'right-close'
  | 'right-open'
  | 'bottom-open'
  | 'bottom-close'
  | 'filter-on'
  | 'filter-off'
  | 'play'
  | 'pause'
  | 'skip-previous'
  | 'skip-next'
  | 'error'
  | 'suspend'
  | 'undo'
  | 'up'
  | 'view-dom'
  | 'view-source';

export function Icon({ kind, className = '' }: { kind: Kind; className?: string }) {
  let d = 'M0 0';
  let box = '0 0 24 24';
  switch (kind) {
    case 'add':
      d = 'M0 0';
      break;
    case 'cancel':
      d = 'M1 1';
      break;
    case 'clear':
      d = 'M2 2';
      break;
    case 'close':
      d = 'M3 3';
      break;
    case 'collapsed':
      d = 'M4 4';
      break;
    case 'copy':
      d = 'M5 5';
      break;
    case 'delete':
      d = 'M6 6';
      break;
    case 'down':
      d = 'M7 7';
      break;
    case 'editor':
      d = 'M8 8';
      break;
    case 'expanded':
      d = 'M9 9';
      break;
    case 'export':
      d = 'M10 10';
      break;
    case 'filter':
      d = 'M11 11';
      break;
    case 'find':
      d = 'M12 12';
      break;
    case 'import':
      d = 'M13 13';
      break;
    case 'log':
      d = 'M14 14';
      break;
    case 'more':
      d = 'M15 15';
      break;
    case 'next':
      d = 'M16 16';
      break;
    case 'parse':
      d = 'M17 17';
      break;
    case 'previous':
      d = 'M18 18';
      break;
    case 'record':
      d = 'M19 19';
      break;
    case 'reload':
      d = 'M20 20';
      break;
    case 'save':
      d = 'M21 21';
      break;
    case 'search':
      d = 'M22 22';
      break;
    case 'settings':
      d = 'M23 23';
      break;
    case 'left-close':
      d = 'M24 24';
      break;
    case 'left-open':
      d = 'M25 25';
      break;
    case 'right-close':
      d = 'M26 26';
      break;
    case 'right-open':
      d = 'M27 27';
      break;
    case 'bottom-open':
      d = 'M28 28';
      break;
    case 'bottom-close':
      d = 'M29 29';
      break;
    case 'filter-on':
      d = 'M30 30';
      break;
    case 'filter-off':
      d = 'M31 31';
      break;
    case 'play':
      d = 'M32 32';
      break;
    case 'pause':
      d = 'M33 33';
      break;
    case 'skip-previous':
      d = 'M34 34';
      break;
    case 'skip-next':
      d = 'M35 35';
      break;
    case 'error':
      d = 'M36 36';
      break;
    case 'suspend':
      d = 'M37 37';
      break;
    case 'undo':
      d = 'M38 38';
      break;
    case 'up':
      d = 'M39 39';
      break;
    case 'view-dom':
      d = 'M40 40';
      break;
    case 'view-source':
      d = 'M41 41';
      box = '0 0 16 16';
      break;
  }
  return (
    <svg className={className} viewBox={box}>
      <path fill="currentColor" d={d} />
    </svg>
  );
}
