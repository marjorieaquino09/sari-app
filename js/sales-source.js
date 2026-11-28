import { db } from "./firebase-config.js";
import {
  collection,
  query,
  where,
  getDocs,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

export function saleTime(data) {
  if (data.createdAt && typeof data.createdAt.toMillis === "function") {
    return data.createdAt.toMillis();
  }
  if (data.createdAtMs) return Number(data.createdAtMs);
  if (data.created_at && typeof data.created_at.toMillis === "function") {
    return data.created_at.toMillis();
  }
  if (data.timestamp && typeof data.timestamp.toMillis === "function") {
    return data.timestamp.toMillis();
  }
  if (data.date) {
    const parsed = Date.parse(data.date);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Date.now();
}

export function saleAmount(data) {
  return Number(data.total_amount || data.totalAmount || data.total || 0);
}

function hasItems(data) {
  const lists = [data.items, data.cart, data.products, data.orderItems];
  if (lists.some((l) => Array.isArray(l) && l.length > 0)) return true;
  return Boolean(data.itemName || data.productName);
}

function isCreditPayment(data) {
  const type = String(data.type || "").trim().toLowerCase();
  return type === "credit_payment" || Boolean(data.credit_id || data.creditId);
}

function mergeSales(groups) {
  const seenIds = new Set();
  const seenSigs = new Set();
  const out = [];

  groups.forEach(({ docs, skipWebApp }) => {
    const groupSigs = [];

    docs.forEach((d) => {
      const data = d.data();

      if (skipWebApp && data.source === "web_app") return;
      if (isCreditPayment(data)) return;

      const amount = saleAmount(data);
      if (!hasItems(data) && amount <= 0) return;

      const refs = [d.id, data.saleId, data.orderId, data.transactionId]
        .filter(Boolean)
        .map(String);
      if (refs.some((r) => seenIds.has(r))) return;

      const sig = `${amount}|${Math.floor(saleTime(data) / 10000)}`;
      if (seenSigs.has(sig)) return;

      refs.forEach((r) => seenIds.add(r));
      groupSigs.push(sig);
      out.push({ id: d.id, ...data, totalAmount: amount });
    });

    groupSigs.forEach((s) => seenSigs.add(s));
  });

  return out;
}

function buildGroups(state) {
  return [
    { docs: state.root, skipWebApp: false },
    { docs: state.legacy, skipWebApp: false },
    { docs: state.orders, skipWebApp: true }
  ];
}

export async function fetchSales(userId) {
  const safeDocs = (promise) =>
    promise.then((s) => s.docs).catch((e) => {
      console.error("Sales fetch error:", e);
      return [];
    });

  const [root, orders, legacy] = await Promise.all([
    safeDocs(
      getDocs(query(collection(db, "transactions"), where("userId", "==", userId)))
    ),
    safeDocs(
      getDocs(query(collection(db, "orders"), where("userId", "==", userId)))
    ),
    safeDocs(getDocs(collection(db, "users", userId, "transactions")))
  ]);

  return mergeSales(buildGroups({ root, orders, legacy }));
}

export function listenSales(userId, onChange, onError) {
  const state = { root: [], orders: [], legacy: [] };

  const emit = () => onChange(mergeSales(buildGroups(state)));

  const softError = (e) => {
    console.error("Sales listener error:", e);
    emit();
  };

  const unsubs = [
    onSnapshot(
      query(collection(db, "transactions"), where("userId", "==", userId)),
      (snap) => {
        state.root = snap.docs;
        emit();
      },
      onError || softError
    ),
    onSnapshot(
      query(collection(db, "orders"), where("userId", "==", userId)),
      (snap) => {
        state.orders = snap.docs;
        emit();
      },
      softError
    ),
    onSnapshot(
      collection(db, "users", userId, "transactions"),
      (snap) => {
        state.legacy = snap.docs;
        emit();
      },
      softError
    )
  ];

  return () => unsubs.forEach((u) => u());
}