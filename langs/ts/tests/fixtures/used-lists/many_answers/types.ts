export interface Need { code: string; owners: { role: 'lead' | 'aide' | 'guest'; level: number; id: string }[] }
export interface Check { cleared: string[]; spare: string[]; late: string[]; open: string[] }
export interface Row { ref: string; state: 'new' | 'kept' }
export interface Job { needs?: Need[]; lots: string[]; batch: string }
export interface Gate { check(batch: string): Promise<Check> }
export interface Notes { list(batch: string): Promise<string[]> }
export interface Marks { list(batch: string): Promise<string[]> }
export interface Audit { run(batch: string): Promise<{ seen: string[]; lost: string[] }> }
export interface Trail { run(batch: string): Promise<{ codes: string[] }> }
export interface Roll { apply(lots: string[]): Promise<{ rows: Row[]; skipped: string[] }> }
