import { FurnitureProduct, Cart, RoomPlanner } from "./models.js";
import { StorageService } from "./storage.js";
import { formatCurrency, renderProductCard, renderRoomItem, renderCartItem } from "./ui.js";

const STORAGE_KEYS = {
  cart: "furnitureStudio.cart.v1",
  planner: "furnitureStudio.rooms.v1",
  favorites: "furnitureStudio.favorites.v1",
  budget: "furnitureStudio.budget.v1",
  orders: "furnitureStudio.orders.v1"
};

const storage = new StorageService();
const state = {
  products: [],
  filteredProducts: [],
  cart: new Cart(storage.get(STORAGE_KEYS.cart, [])),
  planner: new RoomPlanner(storage.get(STORAGE_KEYS.planner, {})),
  favoriteIds: storage.get(STORAGE_KEYS.favorites, []),
  currentRoom: "მისაღები",
  budget: Number(storage.get(STORAGE_KEYS.budget, 3000)) || 3000
};

// Closure example: the returned function remembers its timer between search events.
function createDebouncer(delay = 250) {
  let timerId;
  return (callback) => {
    window.clearTimeout(timerId);
    timerId = window.setTimeout(callback, delay);
  };
}
const debounceSearch = createDebouncer(260);

// Closure example: this function remembers the toast container and manages one message at a time.
function createToastManager(containerSelector) {
  const $container = $(containerSelector);
  let hideTimer;
  return (message, type = "success") => {
    window.clearTimeout(hideTimer);
    const toastClass = type === "error" ? "toast error" : "toast";
    $container.stop(true, true).html(`<div class="${toastClass}">${message}</div>`).fadeIn(160);
    hideTimer = window.setTimeout(() => $container.fadeOut(250), 2600);
  };
}
const showToast = createToastManager("#toast-region");

export async function initApp() {
  bindStaticEvents();
  restoreFormAndBudget();
  renderCart();
  renderRoomPlanner();
  await loadProducts();
  setupValidation();
  updateNavigationOnScroll();
}

async function loadProducts() {
  try {
    const response = await fetch("data/products.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`პროდუქტების ფაილი ვერ ჩაიტვირთა: ${response.status}`);
    const productData = await response.json();
    if (!Array.isArray(productData) || productData.length === 0) throw new Error("პროდუქტების სია ცარიელია.");

    // Map converts plain JSON records into instances of our Product subclass.
    state.products = productData.map((item) => new FurnitureProduct(item));
    applyFilters(false);
    renderCart();
    renderRoomPlanner();
  } catch (error) {
    console.error("Product loading failed:", error);
    $("#product-grid").html(`<div class="loading-state"><strong>კოლექციის ჩატვირთვა ვერ მოხერხდა.</strong><p>გაუშვი პროექტი Live Server-ით და სცადე გვერდის განახლება.</p></div>`);
    showToast("პროდუქტები ვერ ჩაიტვირთა. გადაამოწმე, რომ საიტი Live Server-ით გაქვს გაშვებული.", "error");
  }
}

function bindStaticEvents() {
  $("#search-input").on("input", () => debounceSearch(() => applyFilters()));
  $("#room-filter, #material-filter, #price-filter, #sort-filter").on("change", () => applyFilters());
  $("#reset-filters, #empty-reset").on("click", resetFilters);

  // Event delegation handles clicks on cards even after the catalog is re-rendered.
  $("#product-grid").on("click", ".color-swatch", function () {
    const $card = $(this).closest(".product-card");
    const image = $(this).data("image");
    const colorName = $(this).data("color-name");
    $card.find(".product-image img").attr("src", image);
    $card.find(".color-label strong").text(colorName);
    $card.find(".color-swatch").removeClass("active");
    $(this).addClass("active");
    $card.attr("data-selected-color", colorName);
  });

  $("#product-grid").on("click", ".add-to-cart", function () {
    const $card = $(this).closest(".product-card");
    const product = findProduct(Number($card.data("product-id")));
    if (!product) return;
    const colorName = getSelectedColor($card, product);
    addToCart(product, colorName);
  });

  $("#product-grid").on("click", ".add-to-room", function () {
    const $card = $(this).closest(".product-card");
    const product = findProduct(Number($card.data("product-id")));
    if (!product) return;
    const colorName = getSelectedColor($card, product);
    state.currentRoom = $("#planner-room").val() || "მისაღები";
    state.planner.add(state.currentRoom, product.id, colorName);
    savePlanner();
    renderRoomPlanner();
    showToast(`${product.name} დაემატა ოთახს „${state.currentRoom}“.`);
  });

  $("#product-grid").on("click", ".favorite-button", function () {
    const id = Number($(this).closest(".product-card").data("product-id"));
    const isFavorite = state.favoriteIds.includes(id);
    state.favoriteIds = isFavorite ? state.favoriteIds.filter((entry) => entry !== id) : [...state.favoriteIds, id];
    storage.set(STORAGE_KEYS.favorites, state.favoriteIds);
    $(this).toggleClass("is-favorite", !isFavorite).attr("aria-pressed", String(!isFavorite)).text(isFavorite ? "♡" : "♥");
    showToast(isFavorite ? "პროდუქტი ფავორიტებიდან წაიშალა." : "პროდუქტი ფავორიტებში დაემატა.");
  });

  $("#planner-room").on("change", function () {
    state.currentRoom = $(this).val();
    renderRoomPlanner();
  });
  $("#room-budget").on("input change", function () {
    state.budget = Math.max(0, Number($(this).val()) || 0);
    storage.set(STORAGE_KEYS.budget, state.budget);
    renderRoomPlanner();
  });
  $("#room-board").on("click", ".room-item-remove", function () {
    state.planner.remove(state.currentRoom, Number($(this).data("product-id")), String($(this).data("color-name")));
    savePlanner();
    renderRoomPlanner();
    showToast("ნივთი ოთახიდან წაიშალა.");
  });
  $("#room-clear").on("click", () => {
    state.planner.clearRoom(state.currentRoom);
    savePlanner();
    renderRoomPlanner();
    showToast("ოთახის სია გასუფთავდა.");
  });
  $("#room-add-all").on("click", addRoomItemsToCart);

  $("#cart-items").on("click", ".quantity-minus, .quantity-plus, .remove-cart-item", function () {
    const $line = $(this).closest(".cart-line");
    const productId = Number($line.data("product-id"));
    const colorName = String($line.data("color-name"));
    const item = state.cart.items.find((entry) => entry.productId === productId && entry.colorName === colorName);
    if (!item) return;
    if ($(this).hasClass("remove-cart-item")) state.cart.remove(productId, colorName);
    else state.cart.setQuantity(productId, colorName, item.quantity + ($(this).hasClass("quantity-plus") ? 1 : -1));
    saveCart();
    renderCart();
  });
  $("#clear-cart").on("click", () => {
    state.cart.clear();
    saveCart();
    renderCart();
    showToast("კალათა გასუფთავდა.");
  });

  // jQuery UI effect #1: mobile navigation opens and closes with slideToggle().
  $("#mobile-menu-button").on("click", function () {
    const expanded = $(this).attr("aria-expanded") === "true";
    $(this).attr("aria-expanded", String(!expanded));
    $(this).attr("aria-label", expanded ? "მენიუს გახსნა" : "მენიუს დახურვა");
    $("#main-nav").stop(true, true).slideToggle(180, function () {
      // Keep the navigation as a flex container after jQuery finishes its animation.
      if ($(this).is(":visible")) $(this).css("display", "flex");
    });
  });
  $("#main-nav a").on("click", () => {
    if (window.matchMedia("(max-width: 760px)").matches) {
      $("#main-nav").stop(true, true).slideUp(150);
      $("#mobile-menu-button").attr({ "aria-expanded": "false", "aria-label": "მენიუს გახსნა" });
    }
  });
  // Clear the mobile menu's inline display value when returning to desktop width.
  $(window).on("resize", () => {
    if (window.matchMedia("(min-width: 761px)").matches) {
      $("#main-nav").stop(true, true).css("display", "");
      $("#mobile-menu-button").attr({ "aria-expanded": "false", "aria-label": "მენიუს გახსნა" });
    }
  });

  $("#checkout-form").on("submit", function (event) {
    if (!$.fn.validate) {
      event.preventDefault();
      if (this.checkValidity()) handleCheckout();
      else this.reportValidity();
    }
  });

  $("#back-to-top").on("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  $(window).on("scroll", updateNavigationOnScroll);
}

function applyFilters(animate = true) {
  const query = String($("#search-input").val() || "").trim().toLocaleLowerCase("ka-GE");
  const room = $("#room-filter").val();
  const material = $("#material-filter").val();
  const priceRange = $("#price-filter").val();
  const sort = $("#sort-filter").val();

  let results = state.products.filter((product) => {
    const matchesQuery = !query || [product.name, product.category, product.material, product.room].some((value) => value.toLocaleLowerCase("ka-GE").includes(query));
    const matchesRoom = room === "all" || product.room === room;
    const matchesMaterial = material === "all" || product.material === material;
    let matchesPrice = true;
    if (priceRange !== "all") {
      const [minimum, maximum] = priceRange.split("-").map(Number);
      matchesPrice = product.price >= minimum && product.price <= maximum;
    }
    return matchesQuery && matchesRoom && matchesMaterial && matchesPrice;
  });

  if (sort === "low-high") results.sort((a, b) => a.price - b.price);
  if (sort === "high-low") results.sort((a, b) => b.price - a.price);
  if (sort === "name") results.sort((a, b) => a.name.localeCompare(b.name, "ka"));

  state.filteredProducts = results;
  const updateGrid = () => {
    $("#product-grid").html(results.map((product) => renderProductCard(product, state.favoriteIds)).join(""));
    $("#results-count").text(`ნაჩვენებია ${results.length} / ${state.products.length} ნივთი`);
    $("#empty-state").toggleClass("hidden", results.length > 0);
  };

  if (animate && state.products.length) {
    // jQuery UI effect #2: the product grid fades while filtered results are replaced.
    $("#product-grid").stop(true, true).fadeTo(100, 0.35, () => {
      updateGrid();
      $("#product-grid").fadeTo(170, 1);
    });
  } else {
    updateGrid();
  }
}

function resetFilters() {
  $("#search-input").val("");
  $("#room-filter, #material-filter, #price-filter").val("all");
  $("#sort-filter").val("featured");
  applyFilters();
}

function findProduct(productId) {
  return state.products.find((product) => product.id === productId);
}

function getSelectedColor($card, product) {
  return String($card.attr("data-selected-color") || $card.find(".color-swatch.active").data("color-name") || product.defaultColor.name);
}

function addToCart(product, colorName) {
  state.cart.add(product.id, colorName);
  saveCart();
  renderCart();
  showToast(`${product.name} დაემატა კალათაში.`);
  // jQuery UI effect #3: animate the cart badge to make the state change visible.
  $("#header-cart-count").stop(true, true).animate({ opacity: 0.35 }, 80).animate({ opacity: 1 }, 180);
}

function saveCart() {
  storage.set(STORAGE_KEYS.cart, state.cart.items);
}

function savePlanner() {
  storage.set(STORAGE_KEYS.planner, state.planner.rooms);
}

function renderCart() {
  if (!state.products.length) {
    updateCartCounters();
    return;
  }
  const validItems = state.cart.items.filter((item) => findProduct(item.productId));
  state.cart.items = validItems;
  const html = validItems.map((item) => {
    const product = findProduct(item.productId);
    return product ? renderCartItem(product, item) : "";
  }).join("");
  $("#cart-items").html(html || `<div class="cart-empty"><span>♡</span><strong>კალათა ცარიელია</strong><p>დაათვალიერე კოლექცია და დაამატე სასურველი ნივთები.</p><a href="#collection" class="text-link">კოლექციაზე გადასვლა →</a></div>`);

  const subtotal = state.cart.getSubtotal(state.products);
  const shipping = subtotal === 0 || subtotal >= 500 ? 0 : 20;
  $("#cart-subtotal").text(formatCurrency(subtotal));
  $("#shipping-cost").text(shipping === 0 ? (subtotal === 0 ? formatCurrency(0) : "უფასო") : formatCurrency(shipping));
  $("#cart-total").text(formatCurrency(subtotal + shipping));
  saveCart();
  updateCartCounters();
}

function updateCartCounters() {
  const count = state.cart.itemCount;
  $("#header-cart-count").text(count);
  $("#cart-title-count").text(`(${count})`);
}

function renderRoomPlanner() {
  const $roomSelect = $("#planner-room");
  if ($roomSelect.length && $roomSelect.val()) state.currentRoom = $roomSelect.val();
  const items = state.planner.getItems(state.currentRoom);
  const rows = items.map((item) => {
    const product = findProduct(item.productId);
    return product ? renderRoomItem(product, item) : "";
  }).join("");
  $("#room-board").html(rows || `<div class="room-empty"><span>＋</span><strong>ოთახი ჯერ ცარიელია</strong><small>კოლექციაში აირჩიე „ოთახში დამატება“</small></div>`);

  const count = state.planner.getCount(state.currentRoom);
  const total = state.planner.getTotal(state.currentRoom, state.products);
  const percentage = state.budget > 0 ? Math.round((total / state.budget) * 100) : (total > 0 ? 100 : 0);
  const safePercentage = Math.min(100, percentage);
  $("#room-item-count").text(`${count} ნივთი`);
  $("#room-total").text(formatCurrency(total));
  $("#budget-percent").text(`${percentage}%`);
  $("#budget-progress").css("width", `${safePercentage}%`);
  $(".budget-progress-wrap").toggleClass("over-budget", total > state.budget);
  const message = total > state.budget ? `ბიუჯეტს ${formatCurrency(total - state.budget)}-ით გადააჭარბე.` : `დარჩენილი ბიუჯეტი: ${formatCurrency(state.budget - total)}.`;
  $("#budget-message").text(message);
}

function addRoomItemsToCart() {
  const items = state.planner.getItems(state.currentRoom);
  if (!items.length) {
    showToast("ჯერ დაამატე ავეჯი ოთახის გეგმაში.", "error");
    return;
  }
  items.forEach((item) => {
    const product = findProduct(item.productId);
    if (!product) return;
    for (let index = 0; index < item.quantity; index += 1) state.cart.add(product.id, item.colorName);
  });
  saveCart();
  renderCart();
  showToast("ოთახის ყველა ნივთი კალათაში დაემატა.");
  document.querySelector("#checkout").scrollIntoView({ behavior: "smooth" });
}

function restoreFormAndBudget() {
  $("#room-budget").val(state.budget);
}

function setupValidation() {
  if (!$.fn.validate) {
    console.warn("jQuery Validation plugin was not loaded; native HTML validation will be used.");
    return;
  }
  $.validator.addMethod("georgianPhone", function (value, element) {
    const digits = String(value).replace(/\D/g, "");
    return this.optional(element) || /^5\d{8}$/.test(digits) || /^9955\d{8}$/.test(digits);
  }, "შეიყვანე სწორი ქართული მობილურის ნომერი.");

  $("#checkout-form").validate({
    errorClass: "error",
    errorElement: "label",
    rules: {
      fullName: { required: true, minlength: 3 },
      email: { required: true, email: true },
      phone: { required: true, georgianPhone: true },
      city: { required: true },
      address: { required: true, minlength: 5 }
    },
    messages: {
      fullName: { required: "შეიყვანე სახელი და გვარი.", minlength: "მინიმუმ 3 სიმბოლო." },
      email: { required: "შეიყვანე ელფოსტა.", email: "ელფოსტის ფორმატი არასწორია." },
      phone: { required: "შეიყვანე ტელეფონის ნომერი." },
      city: { required: "აირჩიე ქალაქი." },
      address: { required: "შეიყვანე მისამართი.", minlength: "მისამართი ძალიან მოკლეა." }
    },
    submitHandler: function () {
      handleCheckout();
      return false;
    }
  });
}

function handleCheckout() {
  if (!state.cart.items.length) {
    showToast("შეკვეთის გასაფორმებლად კალათა ცარიელი არ უნდა იყოს.", "error");
    $("#form-status").text("ჯერ დაამატე მინიმუმ ერთი პროდუქტი კალათაში.");
    return;
  }
  const formElement = document.querySelector("#checkout-form");
  const formData = new FormData(formElement);
  const subtotal = state.cart.getSubtotal(state.products);
  const shipping = subtotal >= 500 ? 0 : 20;
  const order = {
    id: `FS-${Date.now().toString().slice(-7)}`,
    createdAt: new Date().toISOString(),
    customer: {
      fullName: formData.get("fullName"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      city: formData.get("city"),
      address: formData.get("address"),
      note: formData.get("note")
    },
    items: [...state.cart.items],
    subtotal,
    shipping,
    total: subtotal + shipping
  };
  const previousOrders = storage.get(STORAGE_KEYS.orders, []);
  storage.set(STORAGE_KEYS.orders, [order, ...previousOrders].slice(0, 10));

  $("#form-status").text(`შეკვეთა ${order.id} წარმატებით შეიქმნა. დემონსტრაციული შეკვეთა შენახულია ამ ბრაუზერში.`);
  showToast(`შეკვეთა ${order.id} მიღებულია. გმადლობთ!`);
  state.cart.clear();
  saveCart();
  renderCart();
  formElement.reset();
  // jQuery UI effect #4: confirmation text gently fades into view.
  $("#form-status").hide().fadeIn(350);
}

function updateNavigationOnScroll() {
  const scrollTop = window.scrollY || document.documentElement.scrollTop;
  if (scrollTop > 480) $("#back-to-top").stop(true, true).fadeIn(160);
  else $("#back-to-top").stop(true, true).fadeOut(160);

  const sections = ["collection", "room-studio", "about"];
  let activeId = "collection";
  sections.forEach((id) => {
    const element = document.getElementById(id);
    if (element && scrollTop + 150 >= element.offsetTop) activeId = id;
  });
  $(".nav-link").removeClass("active").filter(`[href="#${activeId}"]`).addClass("active");
}
