import { db } from "./firebase-config.js";
import { checkAuth } from "./auth.js";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

let currentUserId = null;
let storeName = "My Store";
let allTransactions = [];
let rangeIndex = 0;

const RANGES = ["Today", "This Week", "This Month", "All Time"];

const tableBody = document.getElementById("transactionTableBody");
const statCreditSales = document.getElementById("statCreditSales");
const statCashSales = document.getElementById("statCashSales");
const statTotalTransactions = document.getElementById("statTotalTransactions");
const rangeBtn = document.querySelector(".txn-range-btn");

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function peso(n) {
  return "₱" + Number(n || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function txnTime(txn) {
  if (txn.createdAt && typeof txn.createdAt.toMillis === "function") {
    return txn.createdAt.toMillis();
  }
  if (txn.createdAtMs) return Number(txn.createdAtMs);
  if (txn.timestamp && typeof txn.timestamp.toMillis === "function") {
    return txn.timestamp.toMillis();
  }
  if (txn.date) {
    const parsed = Date.parse(txn.date);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Date.now();
}

function displayCustomer(txn) {
  const name = String(txn.customerName || txn.customer || "").trim();
  return name || "Walk-in Customer";
}

function isCredit(txn) {
  const m = String(txn.paymentMethod || txn.payment || "").toLowerCase();
  return m.includes("credit") || m.includes("utang");
}

function getTxnItems(txn) {
  const rawList = Array.isArray(txn.items)
    ? txn.items
    : Array.isArray(txn.cart)
      ? txn.cart
      : Array.isArray(txn.products)
        ? txn.products
        : Array.isArray(txn.orderItems)
          ? txn.orderItems
          : [];

  if (rawList.length > 0) {
    return rawList.map((item) => ({
      name: item.name || item.productName || item.title || "Item",
      quantity: Number(item.quantity ?? item.qty ?? item.count ?? 1),
      price: Number(item.price ?? item.unitPrice ?? item.sellingPrice ?? 0)
    }));
  }

  if (txn.itemName || txn.productName) {
    return [{
      name: txn.itemName || txn.productName,
      quantity: Number(txn.quantity ?? txn.qty ?? 1),
      price: Number(txn.price ?? txn.totalAmount ?? 0)
    }];
  }

  return [];
}

function itemsSummary(txn) {
  const items = getTxnItems(txn);
  if (!items.length) return "Walang item details";
  return items.map((i) => `${i.name} (x${i.quantity})`).join(", ");
}

function inRange(txn) {
  const t = txnTime(txn);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  if (rangeIndex === 0) return t >= startToday;
  if (rangeIndex === 1) return t >= startToday - 6 * 86400000;
  if (rangeIndex === 2) return t >= new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  return true;
}

function getFiltered() {
  return allTransactions.filter(inRange);
}

function render() {
  const list = getFiltered();

  let creditTotal = 0;
  let cashTotal = 0;
  list.forEach((t) => {
    const amt = Number(t.totalAmount || 0);
    if (isCredit(t)) creditTotal += amt;
    else cashTotal += amt;
  });

  if (statCreditSales) statCreditSales.innerText = peso(creditTotal);
  if (statCashSales) statCashSales.innerText = peso(cashTotal);
  if (statTotalTransactions) statTotalTransactions.innerText = list.length;

  if (!list.length) {
    const hidden = allTransactions.length - list.length;
    const hint = hidden > 0
      ? ` May ${hidden} transaction sa ibang panahon. Pindutin ang "${RANGES[rangeIndex]}" para palitan.`
      : "";
    tableBody.innerHTML = `
      <tr>
        <td colspan="5" class="txn-empty">Walang transaction sa napiling panahon.${hint}</td>
      </tr>`;
    return;
  }

  tableBody.innerHTML = list.map((t) => {
    const credit = isCredit(t);
    return `
      <tr>
        <td><strong>${escapeHtml(t.receiptNo)}</strong></td>
        <td><strong>${escapeHtml(displayCustomer(t))}</strong></td>
        <td><strong>${peso(t.totalAmount)}</strong></td>
        <td><span class="${credit ? "badge-credit" : "badge-cash"}">${credit ? "Credit / Utang" : "Cash"}</span></td>
        <td style="text-align:right;"><button type="button" class="txn-action-btn" data-id="${t.id}"><i class="fa-solid fa-eye"></i> View</button></td>
      </tr>`;
  }).join("");

  tableBody.querySelectorAll(".txn-action-btn").forEach((btn) => {
    btn.addEventListener("click", () => openReceipt(btn.dataset.id));
  });
}

function loadTransactions() {
  onSnapshot(
    query(collection(db, "transactions"), where("userId", "==", currentUserId)),
    (snapshot) => {
      const rows = [];
      snapshot.forEach((d) => {
        const data = d.data();
        const items = getTxnItems({ ...data });
        const amount = Number(data.totalAmount || 0);
        if (items.length === 0 && amount <= 0) return;
        rows.push({ id: d.id, ...data });
      });

      rows.sort((a, b) => txnTime(b) - txnTime(a));
      rows.forEach((t, i) => {
        t.receiptNo = `T-${String(rows.length - i).padStart(4, "0")}`;
      });

      allTransactions = rows;
      render();
    },
    (err) => {
      console.error("Transactions load error:", err);
      tableBody.innerHTML = `
        <tr>
          <td colspan="5" class="txn-empty">Hindi ma-load ang transactions: ${escapeHtml(err.code || err.message)}</td>
        </tr>`;
    }
  );
}

if (rangeBtn) {
  rangeBtn.addEventListener("click", () => {
    rangeIndex = (rangeIndex + 1) % RANGES.length;
    rangeBtn.innerHTML = `${RANGES[rangeIndex]} <i class="fa-solid fa-chevron-down"></i>`;
    render();
  });
}

const receiptModal = document.getElementById("receiptModal");

function openReceipt(id) {
  const t = allTransactions.find((x) => x.id === id);
  if (!t || !receiptModal) return;

  document.getElementById("modalStoreName").innerText = storeName;
  document.getElementById("modalReceiptId").innerText = "#" + t.receiptNo;
  document.getElementById("modalCustomer").innerText = displayCustomer(t);
  document.getElementById("modalPayment").innerText = isCredit(t) ? "Credit / Utang" : "Cash";
  document.getElementById("modalDate").innerText = new Date(txnTime(t)).toLocaleString("en-PH");
  document.getElementById("modalAmount").innerText = peso(t.totalAmount);

  const items = getTxnItems(t);
  document.getElementById("modalItems").innerHTML = items.length
    ? items.map((i) => {
        const qty = Number(i.quantity || 0);
        const price = Number(i.price || 0);
        return `
        <div class="receipt-item" style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px dashed #e2e8f0;font-size:12px;">
          <div class="receipt-item-info" style="display:flex;flex-direction:column;">
            <strong>${escapeHtml(i.name)}</strong>
            <small style="color:#64748b;">${qty} x ${peso(price)}</small>
          </div>
          <strong>${peso(qty * price)}</strong>
        </div>`;
      }).join("")
    : `<div style="text-align:center;color:#999;padding:6px 0;">Walang item na naka-record.</div>`;

  receiptModal.style.display = "flex";
}

function closeReceipt() {
  if (receiptModal) receiptModal.style.display = "none";
}

const closeReceiptBtn = document.getElementById("closeReceiptBtn");
const printReceiptBtn = document.getElementById("printReceiptBtn");

if (closeReceiptBtn) closeReceiptBtn.addEventListener("click", closeReceipt);
if (printReceiptBtn) printReceiptBtn.addEventListener("click", () => window.print());
if (receiptModal) {
  receiptModal.addEventListener("click", (e) => {
    if (e.target === receiptModal) closeReceipt();
  });
}

checkAuth(async (user) => {
  currentUserId = user.uid;

  try {
    const userDoc = await getDoc(doc(db, "users", currentUserId));
    if (userDoc.exists()) {
      const u = userDoc.data();
      storeName = u.store_name || u.full_name || "My Store";
    }
  } catch (err) {
    console.error("Error fetching profile:", err);
  }

  loadTransactions();
});

const exportBtn = document.getElementById("exportBtn");
const exportModal = document.getElementById("exportModal");
const closeExportModal = document.getElementById("closeExportModal");
const cancelExport = document.getElementById("cancelExport");

function openExportModal() {
  if (exportModal) exportModal.classList.add("show");
}

function hideExportModal() {
  if (exportModal) exportModal.classList.remove("show");
}

if (exportBtn) exportBtn.addEventListener("click", openExportModal);
if (closeExportModal) closeExportModal.addEventListener("click", hideExportModal);
if (cancelExport) cancelExport.addEventListener("click", hideExportModal);
if (exportModal) {
  exportModal.addEventListener("click", (e) => {
    if (e.target === exportModal) hideExportModal();
  });
}

function getExportData() {
  return getFiltered().map((t) => ({
    receipt: t.receiptNo,
    customer: displayCustomer(t),
    items: itemsSummary(t),
    amount: Number(t.totalAmount || 0),
    payment: isCredit(t) ? "Credit / Utang" : "Cash",
    date: new Date(txnTime(t)).toLocaleString("en-PH")
  }));
}

function downloadFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function fileStamp() {
  return new Date().toISOString().slice(0, 10);
}

const exportWord = document.getElementById("exportWord");
if (exportWord) {
  exportWord.addEventListener("click", () => {
    const data = getExportData();
    if (!data.length) {
      alert("No transaction records available to export.");
      return;
    }

    const rows = data.map((item) => `
      <tr>
        <td>${escapeHtml(item.receipt)}</td>
        <td>${escapeHtml(item.customer)}</td>
        <td>${escapeHtml(item.items)}</td>
        <td>PHP ${item.amount.toFixed(2)}</td>
        <td>${escapeHtml(item.payment)}</td>
        <td>${escapeHtml(item.date)}</td>
      </tr>`).join("");

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: Arial, sans-serif; padding: 25px; }
          h1, h2, p { text-align: center; }
          table { width: 100%; border-collapse: collapse; margin-top: 25px; }
          th, td { border: 1px solid #ccc; padding: 10px; text-align: left; }
          th { background: #164a41; color: white; }
        </style>
      </head>
      <body>
        <h1>${escapeHtml(storeName)}</h1>
        <h2>Transaction Report (${RANGES[rangeIndex]})</h2>
        <p>Generated: ${new Date().toLocaleString()}</p>
        <table>
          <thead>
            <tr><th>Receipt</th><th>Customer</th><th>Items Purchased</th><th>Amount</th><th>Payment</th><th>Date</th></tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <h3>Total Transactions: ${data.length}</h3>
      </body>
      </html>`;

    downloadFile(
      new Blob(["\ufeff", html], { type: "application/msword" }),
      `SARI_Transactions_${fileStamp()}.doc`
    );
    hideExportModal();
  });
}

const exportPDF = document.getElementById("exportPDF");
if (exportPDF) {
  exportPDF.addEventListener("click", () => {
    const data = getExportData();
    if (!data.length) {
      alert("No transaction records available to export.");
      return;
    }
    if (!window.jspdf || !window.jspdf.jsPDF) {
      alert("PDF library is unavailable. Please check your internet connection.");
      return;
    }

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

    pdf.setFontSize(20);
    pdf.text(storeName, 14, 18);
    pdf.setFontSize(14);
    pdf.text(`Transaction Report (${RANGES[rangeIndex]})`, 14, 27);
    pdf.setFontSize(9);
    pdf.text(`Generated: ${new Date().toLocaleString()}`, 14, 34);

    pdf.autoTable({
      startY: 42,
      head: [["Receipt", "Customer", "Items Purchased", "Amount", "Payment", "Date"]],
      body: data.map((i) => [
        i.receipt,
        i.customer,
        i.items,
        `PHP ${i.amount.toFixed(2)}`,
        i.payment,
        i.date
      ]),
      theme: "grid",
      headStyles: { fillColor: [22, 74, 65], textColor: [255, 255, 255] },
      styles: { fontSize: 9, cellPadding: 4 }
    });

    const finalY = pdf.lastAutoTable.finalY + 10;
    const totalSales = data.reduce((s, i) => s + i.amount, 0);

    pdf.setFontSize(11);
    pdf.text(`Total Transactions: ${data.length}`, 14, finalY);
    pdf.text(`Total Sales: PHP ${totalSales.toFixed(2)}`, 14, finalY + 7);

    pdf.save(`SARI_Transactions_${fileStamp()}.pdf`);
    hideExportModal();
  });
}

const exportExcel = document.getElementById("exportExcel");
if (exportExcel) {
  exportExcel.addEventListener("click", () => {
    const data = getExportData();
    if (!data.length) {
      alert("No transaction records available to export.");
      return;
    }
    if (!window.XLSX) {
      alert("Excel library is unavailable. Please check your internet connection.");
      return;
    }

    const sheetData = [
      ["Receipt", "Customer", "Items Purchased", "Amount (PHP)", "Payment Method", "Date"],
      ...data.map((i) => [i.receipt, i.customer, i.items, i.amount, i.payment, i.date])
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
    worksheet["!cols"] = [{ wch: 15 }, { wch: 22 }, { wch: 35 }, { wch: 18 }, { wch: 20 }, { wch: 25 }];

    const totalSales = data.reduce((s, i) => s + i.amount, 0);
    XLSX.utils.sheet_add_aoa(
      worksheet,
      [[], ["Total Transactions", data.length], ["Total Sales (PHP)", totalSales]],
      { origin: -1 }
    );

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Transactions");
    XLSX.writeFile(workbook, `SARI_Transactions_${fileStamp()}.xlsx`);
    hideExportModal();
  });
}