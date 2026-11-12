import { Column } from 'typeorm';
export class User {
  @Column({ type: 'varchar', length: 20 })
  name!: string;
}
