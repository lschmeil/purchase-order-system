/* =========================================
   ORDER FORM — script.js
   Dynamic rows, calculations, GAS integration
   + Modo escuro / claro
   ========================================= */

// ═══════════════════════════════════════
// CONFIG — Replace with your deployed GAS URL
// ═══════════════════════════════════════
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxAu5YS9rBRaUcUG4YfCaJCSfkcmfdR5pnq1IyfSGv81qJ5wQ2ACbiqAnlnmbiwtPg6/exec";

// ═══════════════════════════════════════
// STATE
// ═══════════════════════════════════════
let rowCounter = 0;

// ═══════════════════════════════════════
// INIT
// ═══════════════════════════════════════
document.addEventListener("DOMContentLoaded", () => {
  setCurrentYear();
  setDefaultDate();
  addRow(); // start with one empty row

  document.getElementById("btn-add-row").addEventListener("click", addRow);
  document.getElementById("btn-reset").addEventListener("click", confirmReset);
  document.getElementById("order-form").addEventListener("submit", handleSubmit);

  // Phone mask
  document.getElementById("phone").addEventListener("input", maskPhone);

  // Theme toggle
  initTheme();
  document.getElementById("theme-toggle").addEventListener("click", toggleTheme);
});

// ═══════════════════════════════════════
// DARK / LIGHT MODE
// ═══════════════════════════════════════

/**
 * Inicializa o tema com base na preferência salva no localStorage
 * ou na preferência do sistema operacional do usuário.
 */
function initTheme() {
  const saved = localStorage.getItem("theme");

  if (saved) {
    applyTheme(saved);
  } else {
    // Detecta preferência do sistema
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(prefersDark ? "dark" : "light");
  }

  // Observa mudanças na preferência do sistema em tempo real
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
    // Só atualiza automaticamente se o usuário não tiver escolhido manualmente
    if (!localStorage.getItem("theme")) {
      applyTheme(e.matches ? "dark" : "light");
    }
  });
}

/**
 * Alterna entre modo claro e escuro ao clicar no botão.
 */
function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "light";
  const next = current === "light" ? "dark" : "light";
  applyTheme(next);
  localStorage.setItem("theme", next); // salva a escolha do usuário
}

/**
 * Aplica o tema ao elemento <html> via atributo data-theme.
 */
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
}

// ═══════════════════════════════════════
// UTILITIES
// ═══════════════════════════════════════
function setCurrentYear() {
  document.getElementById("year").textContent = new Date().getFullYear();
}

function setDefaultDate() {
  const today = new Date().toISOString().split("T")[0];
  document.getElementById("date").value = today;
}

function maskPhone(e) {
  let v = e.target.value.replace(/\D/g, "").slice(0, 11);
  if (v.length > 10) {
    v = v.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");
  } else if (v.length > 6) {
    v = v.replace(/^(\d{2})(\d{4})(\d*)$/, "($1) $2-$3");
  } else if (v.length > 2) {
    v = v.replace(/^(\d{2})(\d*)$/, "($1) $2");
  }
  e.target.value = v;
}

function formatBRL(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value || 0);
}

function parseBRL(str) {
  return parseFloat(str.replace(/[^\d,]/g, "").replace(",", ".")) || 0;
}

// ═══════════════════════════════════════
// ROW MANAGEMENT
// ═══════════════════════════════════════
function addRow() {
  rowCounter++;
  const id = rowCounter;
  const tbody = document.getElementById("items-body");
  const tr = document.createElement("tr");
  tr.dataset.rowId = id;

  tr.innerHTML = `
    <td>
      <input
        type="text"
        placeholder="Ex: Sala, Quarto..."
        data-field="ambiente"
        aria-label="Ambiente"
      />
    </td>
    <td>
      <input
        type="number"
        min="0"
        step="1"
        placeholder="0"
        data-field="qty"
        data-row="${id}"
        aria-label="Quantidade"
      />
    </td>
    <td>
      <input
        type="text"
        placeholder="Descrição do produto ou serviço"
        data-field="desc"
        aria-label="Descrição"
      />
    </td>
    <td>
      <input
        type="number"
        min="0"
        step="0.01"
        placeholder="0,00"
        data-field="unit"
        data-row="${id}"
        aria-label="Valor unitário"
      />
    </td>
    <td>
      <span class="cell-total" id="row-total-${id}">R$ 0,00</span>
    </td>
    <td>
      <button
        type="button"
        class="btn-remove-row"
        onclick="removeRow(${id})"
        aria-label="Remover item"
        title="Remover linha"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <line x1="2" y1="2" x2="12" y2="12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          <line x1="12" y1="2" x2="2" y2="12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
      </button>
    </td>
  `;

  // Attach calc listeners
  const qtyInput  = tr.querySelector('[data-field="qty"]');
  const unitInput = tr.querySelector('[data-field="unit"]');

  qtyInput.addEventListener("input",  () => calcRowTotal(id));
  unitInput.addEventListener("input", () => calcRowTotal(id));

  tbody.appendChild(tr);
  updateRemoveButtons();

  // Focus first input of new row
  tr.querySelector('[data-field="ambiente"]').focus();
}

function removeRow(id) {
  const row = document.querySelector(`tr[data-row-id="${id}"]`);
  if (!row) return;

  const tbody = document.getElementById("items-body");
  if (tbody.children.length === 1) {
    showToastError("O pedido precisa ter ao menos um item.");
    return;
  }

  row.style.transition = "opacity .2s, transform .2s";
  row.style.opacity = "0";
  row.style.transform = "translateX(10px)";

  setTimeout(() => {
    row.remove();
    calcGrandTotal();
    updateRemoveButtons();
  }, 200);
}

function updateRemoveButtons() {
  const tbody = document.getElementById("items-body");
  const buttons = tbody.querySelectorAll(".btn-remove-row");
  buttons.forEach(btn => {
    btn.style.opacity = tbody.children.length <= 1 ? "0.3" : "1";
    btn.style.pointerEvents = tbody.children.length <= 1 ? "none" : "auto";
  });
}

// ═══════════════════════════════════════
// CALCULATIONS
// ═══════════════════════════════════════
function calcRowTotal(id) {
  const row = document.querySelector(`tr[data-row-id="${id}"]`);
  if (!row) return 0;

  const qty  = parseFloat(row.querySelector('[data-field="qty"]').value) || 0;
  const unit = parseFloat(row.querySelector('[data-field="unit"]').value) || 0;
  const total = qty * unit;

  const span = document.getElementById(`row-total-${id}`);
  if (span) span.textContent = formatBRL(total);

  calcGrandTotal();
  return total;
}

function calcGrandTotal() {
  const tbody = document.getElementById("items-body");
  let grand = 0;

  Array.from(tbody.rows).forEach(row => {
    const qty  = parseFloat(row.querySelector('[data-field="qty"]')?.value)  || 0;
    const unit = parseFloat(row.querySelector('[data-field="unit"]')?.value) || 0;
    grand += qty * unit;
  });

  document.getElementById("subtotal-display").textContent  = formatBRL(grand);
  document.getElementById("grand-total-display").textContent = formatBRL(grand);
  return grand;
}

// ═══════════════════════════════════════
// VALIDATION
// ═══════════════════════════════════════
function validateForm() {
  let valid = true;

  // Clear previous errors
  document.querySelectorAll(".field-group.has-error").forEach(el => {
    el.classList.remove("has-error");
  });

  // Validate header fields
  const required = [
    { id: "date",          parent: "field-group--date" },
    { id: "customer-name", parent: "field-group--name" },
    { id: "phone",         parent: "field-group--phone" },
    { id: "seller",        parent: "field-group--seller" },
  ];

  required.forEach(({ id }) => {
    const input = document.getElementById(id);
    if (!input) return;
    const group = input.closest(".field-group");
    if (!input.value.trim()) {
      group.classList.add("has-error");
      valid = false;
    }
  });

  // Validate order number
  const orderNumber = document.getElementById("order-number").value.trim();
  if (!orderNumber) {
    showToastError("Informe o número do pedido antes de enviar.");
    valid = false;
  }

  // Validate at least one item with data
  const tbody = document.getElementById("items-body");
  const hasItems = Array.from(tbody.rows).some(row => {
    const desc = row.querySelector('[data-field="desc"]')?.value.trim();
    const qty  = parseFloat(row.querySelector('[data-field="qty"]')?.value);
    return desc && qty > 0;
  });

  if (!hasItems) {
    showToastError("Adicione pelo menos um item com descrição e quantidade.");
    valid = false;
  }

  // Scroll to first error
  if (!valid) {
    const firstError = document.querySelector(".field-group.has-error input");
    if (firstError) {
      firstError.scrollIntoView({ behavior: "smooth", block: "center" });
      firstError.focus();
    }
  }

  return valid;
}

// ═══════════════════════════════════════
// COLLECT DATA
// ═══════════════════════════════════════
function collectData() {
  const tbody = document.getElementById("items-body");

  const header = {
    date:         document.getElementById("date").value,
    customerName: document.getElementById("customer-name").value.trim(),
    address:      document.getElementById("address").value.trim(),
    neighborhood: document.getElementById("neighborhood").value.trim(),
    city:         document.getElementById("city").value.trim(),
    phone:        document.getElementById("phone").value.trim(),
    seller:       document.getElementById("seller").value.trim(),
    notes:        document.getElementById("notes").value.trim(),
    orderTotal:   calcGrandTotal(),
    orderNumber:  document.getElementById("order-number").value.trim(),
    submittedAt:  new Date().toISOString(),
  };

  const items = Array.from(tbody.rows).map(row => ({
    ambiente:    row.querySelector('[data-field="ambiente"]')?.value.trim() || "",
    quantity:    parseFloat(row.querySelector('[data-field="qty"]')?.value) || 0,
    description: row.querySelector('[data-field="desc"]')?.value.trim() || "",
    unitValue:   parseFloat(row.querySelector('[data-field="unit"]')?.value) || 0,
    total:       (parseFloat(row.querySelector('[data-field="qty"]')?.value) || 0) *
                 (parseFloat(row.querySelector('[data-field="unit"]')?.value) || 0),
  })).filter(item => item.description || item.quantity);

  return { header, items };
}

// ═══════════════════════════════════════
// SUBMIT
// ═══════════════════════════════════════
async function handleSubmit(e) {
  e.preventDefault();

  if (!validateForm()) return;

  const btn = document.getElementById("btn-submit");
  setLoading(btn, true);

  const payload = collectData();

  try {
    const response = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain" }, // GAS requires text/plain for no-cors
      body: JSON.stringify(payload),
    });

    // GAS with no-cors won't return readable response, so we treat any completed fetch as success
    showToast();
    setTimeout(resetForm, 1800);

  } catch (err) {
    console.error("Submission error:", err);
    // If URL is placeholder, show demo success
    if (APPS_SCRIPT_URL.includes("YOUR_DEPLOYMENT_ID")) {
      showToast();
      setTimeout(resetForm, 1800);
    } else {
      showToastError("Não foi possível conectar ao servidor. Tente novamente.");
    }
  } finally {
    setLoading(btn, false);
  }
}

function setLoading(btn, state) {
  if (state) {
    btn.classList.add("is-loading");
    btn.disabled = true;
  } else {
    btn.classList.remove("is-loading");
    btn.disabled = false;
  }
}

// ═══════════════════════════════════════
// RESET
// ═══════════════════════════════════════
function confirmReset() {
  if (!confirm("Deseja limpar todos os dados do formulário?")) return;
  resetForm();
}

function resetForm() {
  document.getElementById("order-form").reset();
  setDefaultDate();

  document.getElementById("order-number").value = "";

  // Clear all rows and add one fresh
  document.getElementById("items-body").innerHTML = "";
  rowCounter = 0;
  addRow();

  calcGrandTotal();

  // Clear validation errors
  document.querySelectorAll(".field-group.has-error").forEach(el => {
    el.classList.remove("has-error");
  });

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ═══════════════════════════════════════
// TOAST NOTIFICATIONS
// ═══════════════════════════════════════
function showToast() {
  const toast = document.getElementById("toast");
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 4000);
}

function showToastError(msg) {
  const toast = document.getElementById("toast-error");
  if (msg) document.getElementById("error-msg").textContent = msg;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 4500);
}

// ═══════════════════════════════════════
// INPUT CLEARING ON FOCUS (UX)
// ═══════════════════════════════════════
document.addEventListener("focusin", (e) => {
  const group = e.target.closest?.(".field-group");
  if (group?.classList.contains("has-error")) {
    group.classList.remove("has-error");
  }
});