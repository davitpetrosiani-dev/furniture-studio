export function formatCurrency(value) {
  const amount = Number(value) || 0;
  try {
    return `${new Intl.NumberFormat("ka-GE", { maximumFractionDigits: 0 }).format(amount)} ₾`;
  } catch {
    return `${Math.round(amount).toLocaleString("en-US")} ₾`;
  }
}

export function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

export function renderProductCard(product, favoriteIds = []) {
  const defaultColor = product.defaultColor;
  const swatches = product.colors.map((color, index) => `
    <button class="color-swatch ${index === 0 ? "active" : ""}"
      type="button" title="${escapeHTML(color.name)}" aria-label="ფერი: ${escapeHTML(color.name)}"
      data-color-name="${escapeHTML(color.name)}" data-image="${escapeHTML(color.image)}"
      style="background:${escapeHTML(color.hex)}"></button>
  `).join("");

  return `
    <article class="product-card" data-product-id="${product.id}">
      <div class="product-image">
        <img src="${escapeHTML(defaultColor.image)}" alt="${escapeHTML(product.name)}" loading="lazy"
          onerror="this.onerror=null;this.src='assets/img/furniture-placeholder.svg'" />
        ${product.tag ? `<span class="product-tag">${escapeHTML(product.tag)}</span>` : ""}
        <button class="favorite-button ${favoriteIds.includes(product.id) ? "is-favorite" : ""}" type="button"
          aria-label="ფავორიტებში დამატება" aria-pressed="${favoriteIds.includes(product.id)}">${favoriteIds.includes(product.id) ? "♥" : "♡"}</button>
      </div>
      <div class="product-info">
        <div class="product-meta-line"><span>${escapeHTML(product.category)}</span><span>${escapeHTML(product.room)}</span></div>
        <h3>${escapeHTML(product.name)}</h3>
        <p class="product-description">${escapeHTML(product.description)}</p>
        <div class="product-price-row"><span class="product-price">${formatCurrency(product.price)}</span>
          ${product.oldPrice ? `<span class="product-old-price">${formatCurrency(product.oldPrice)}</span>` : ""}
          ${product.discountPercent ? `<span class="discount-label">-${product.discountPercent}%</span>` : ""}
        </div>
        <div class="product-colors"><span class="color-label">ფერი: <strong>${escapeHTML(defaultColor.name)}</strong></span><div class="color-swatches">${swatches}</div></div>
        <div class="product-actions">
          <button class="product-action primary add-to-cart" type="button">კალათაში დამატება +</button>
          <button class="product-action add-to-room" type="button">ოთახში დამატება ↗</button>
        </div>
      </div>
    </article>
  `;
}

export function renderRoomItem(product, item) {
  const color = product.colors.find((entry) => entry.name === item.colorName) || product.defaultColor;
  return `
    <div class="room-item">
      <img src="${escapeHTML(color.image)}" alt="${escapeHTML(product.name)}" onerror="this.onerror=null;this.src='assets/img/furniture-placeholder.svg'" />
      <div class="room-item-copy"><strong>${escapeHTML(product.name)}</strong><small>${escapeHTML(item.colorName)} · ${item.quantity} ც.</small></div>
      <strong class="room-item-price">${formatCurrency(product.price * item.quantity)}</strong>
      <button class="room-item-remove" type="button" data-product-id="${product.id}" data-color-name="${escapeHTML(item.colorName)}" aria-label="ოთახიდან წაშლა">×</button>
    </div>
  `;
}

export function renderCartItem(product, item) {
  const color = product.colors.find((entry) => entry.name === item.colorName) || product.defaultColor;
  return `
    <div class="cart-line" data-product-id="${product.id}" data-color-name="${escapeHTML(item.colorName)}">
      <img src="${escapeHTML(color.image)}" alt="${escapeHTML(product.name)}" onerror="this.onerror=null;this.src='assets/img/furniture-placeholder.svg'" />
      <div class="cart-line-info">
        <strong>${escapeHTML(product.name)}</strong>
        <small>${escapeHTML(item.colorName)} · ${escapeHTML(product.material)}</small>
        <div class="quantity-control">
          <button type="button" class="quantity-minus" aria-label="რაოდენობის შემცირება">−</button>
          <span>${item.quantity}</span>
          <button type="button" class="quantity-plus" aria-label="რაოდენობის გაზრდა">+</button>
        </div>
      </div>
      <div class="cart-line-end"><strong>${formatCurrency(product.price * item.quantity)}</strong><button class="remove-cart-item" type="button">წაშლა</button></div>
    </div>
  `;
}
