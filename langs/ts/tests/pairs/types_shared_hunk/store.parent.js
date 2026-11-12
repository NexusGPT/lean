export class Store {
  constructor() {
    this.items = [];
  }

  /**
   * @param {string} item
   */
  add(item) {
    this.items.push(item);
  }
}
