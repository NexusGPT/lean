import { Column } from 'typeorm';
export class User {
  @Column({ type: 'varchar', length: 10 })
  name!: string;
}
