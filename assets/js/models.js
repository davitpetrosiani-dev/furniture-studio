// Core data models: Product, FurnitureProduct, Cart and RoomPlanner.

export class Product {
  constructor({ id, name, category, room, material, price, oldPrice, tag, description, dimensions, colors }) {
    this.id = Number(id);
    this.name = name;
    this.category = category;
    this.room = room;
    this.material = material;
    this.price = Number(price);
    this.oldPrice = oldPrice ? Number(oldPrice) : null;
    this.tag = tag || "";
    this.description = description || "";
    this.dimensions = dimensions || "";
    this.colors = Array.isArray(colors) ? colors : [];
  }

  get defaultColor() {
    return this.colors[0] || { name: "სტანდარტული", hex: "#c7c4b9", image: "assets/img/furniture-placeholder.svg" };
  }

  get image() {
    return this.defaultColor.image;
  }
}

// Inheritance example: FurnitureProduct extends the general Product class.
export class FurnitureProduct extends Product {
  constructor(data) {
    super(data);
    this.productType = "furniture";
  }

  get discountPercent() {
    if (!this.oldPrice || this.oldPrice <= this.price) return 0;
    return Math.round(((this.oldPrice - this.price) / this.oldPrice) * 100);
  }

  get shortDetails() {
    return `${this.room} · ${this.material}`;
  }
}

export class Cart {
  constructor(savedItems = []) {
    this.items = Array.isArray(savedItems) ? savedItems : [];
  }

  add(productId, colorName) {
    const existing = this.items.find((item) => item.productId === productId && item.colorName === colorName);
    if (existing) {
      existing.quantity += 1;
    } else {
      this.items.push({ productId, colorName, quantity: 1 });
    }
  }

  setQuantity(productId, colorName, quantity) {
    const item = this.items.find((entry) => entry.productId === productId && entry.colorName === colorName);
    if (!item) return;
    if (quantity <= 0) {
      this.remove(productId, colorName);
      return;
    }
    item.quantity = Math.min(99, Number(quantity));
  }

  remove(productId, colorName) {
    this.items = this.items.filter((item) => !(item.productId === productId && item.colorName === colorName));
  }

  clear() {
    this.items = [];
  }

  get itemCount() {
    return this.items.reduce((sum, item) => sum + item.quantity, 0);
  }

  getSubtotal(products) {
    return this.items.reduce((sum, item) => {
      const product = products.find((entry) => entry.id === item.productId);
      return sum + (product ? product.price * item.quantity : 0);
    }, 0);
  }
}

export class RoomPlanner {
  constructor(savedRooms = {}) {
    this.rooms = savedRooms && typeof savedRooms === "object" ? savedRooms : {};
  }

  add(roomName, productId, colorName) {
    if (!Array.isArray(this.rooms[roomName])) this.rooms[roomName] = [];
    const existing = this.rooms[roomName].find((item) => item.productId === productId && item.colorName === colorName);
    if (existing) existing.quantity += 1;
    else this.rooms[roomName].push({ productId, colorName, quantity: 1 });
  }

  getItems(roomName) {
    return Array.isArray(this.rooms[roomName]) ? this.rooms[roomName] : [];
  }

  remove(roomName, productId, colorName) {
    this.rooms[roomName] = this.getItems(roomName).filter(
      (item) => !(item.productId === productId && item.colorName === colorName)
    );
  }

  clearRoom(roomName) {
    this.rooms[roomName] = [];
  }

  getCount(roomName) {
    return this.getItems(roomName).reduce((sum, item) => sum + item.quantity, 0);
  }

  getTotal(roomName, products) {
    return this.getItems(roomName).reduce((sum, item) => {
      const product = products.find((entry) => entry.id === item.productId);
      return sum + (product ? product.price * item.quantity : 0);
    }, 0);
  }
}
