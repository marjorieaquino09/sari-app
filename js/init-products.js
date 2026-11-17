
import { db } from "./firebase-config.js";

import {
  collection,
  getDocs,
  writeBatch,
  doc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// ==========================================
// DEFAULT PRODUCTS
// ==========================================

const defaultProducts = [
  // HOUSEHOLD
  { name: "Sisters Sanitary Pad", category: "Household", price: 38, stock: 15, image: "sist.jpg" },
  { name: "Modess Sanitary Napkin 8s", category: "Household", price: 45, stock: 15, image: "mod.jpg" },
  { name: "Scotch Brite Sponge", category: "Household", price: 25, stock: 15, image: "sb.jpg" },
  { name: "Katol (Mosquito Coil)", category: "Household", price: 22, stock: 20, image: "kat.jpg" },
  { name: "Zonrox Bleach 250ml", category: "Household", price: 22, stock: 15, image: "zon.jpg" },
  { name: "Champion Bar Soap", category: "Household", price: 28, stock: 25, image: "champ.jpg" },
  { name: "Downy Fabric Conditioner Sachet", category: "Household", price: 8, stock: 50, image: "down.jpg" },
  { name: "Sunsilk Shampoo Sachet", category: "Household", price: 7, stock: 50, image: "suns.jpg" },
  { name: "Colgate Toothpaste Small", category: "Household", price: 24, stock: 20, image: "colg.jpg" },
  { name: "Creamsilk Conditioner Sachet", category: "Household", price: 8, stock: 50, image: "cream.jpg" },
  { name: "Palmolive Shampoo Sachet", category: "Household", price: 7, stock: 50, image: "palm.jpg" },
  { name: "Safeguard Bar Soap White", category: "Household", price: 32, stock: 25, image: "safe.jpg" },

  // BEVERAGE
  { name: "Gatorade Blue Bolt", category: "Beverage", price: 40, stock: 15, image: "gat.jpg" },
  { name: "Zesto Juice Orange", category: "Beverage", price: 10, stock: 30, image: "zes_o.jpg" },
  { name: "Zesto Juice Apple", category: "Beverage", price: 10, stock: 30, image: "zes_a.jpg" },
  { name: "Sprite 1.5L", category: "Beverage", price: 72, stock: 10, image: "spr_15.jpg" },
  { name: "Royal 1.5L", category: "Beverage", price: 72, stock: 10, image: "roy_15.jpg" },
  { name: "Nature's Spring 500ml", category: "Beverage", price: 12, stock: 40, image: "nat.jpg" },
  { name: "C2 Apple 500ml", category: "Beverage", price: 25, stock: 25, image: "c2_a.jpg" },
  { name: "Sting Energy Drink", category: "Beverage", price: 25, stock: 30, image: "sti.jpg" },
  { name: "Coke 500ml", category: "Beverage", price: 35, stock: 24, image: "cok.jpg" },

  // CANNED
  { name: "Hunt's Pork and Beans", category: "Canned", price: 0, stock: 0, image: "hun.jpg" },
  { name: "Young's Town Sardines", category: "Canned", price: 26, stock: 20, image: "yt.jpg" },
  { name: "San Marino Corned Tuna", category: "Canned", price: 35, stock: 20, image: "sm_tuna.jpg" },
  { name: "CDO Carne Norte", category: "Canned", price: 28, stock: 15, image: "cdo.jpg" },
  { name: "Purefoods Corned Beef", category: "Canned", price: 55, stock: 12, image: "pf.jpg" },
  { name: "Argentina Meat Loaf", category: "Canned", price: 25, stock: 18, image: "arg_ml.jpg" },
  { name: "Argentina Corned Beef", category: "Canned", price: 32, stock: 15, image: "arg_cb.jpg" },
  { name: "Century Tuna Hot & Spicy", category: "Canned", price: 39, stock: 15, image: "cen_spi.jpg" },
  { name: "Century Tuna Flakes in Oil", category: "Canned", price: 38, stock: 15, image: "cen_oil.jpg" },
  { name: "Ligo Sardines Red", category: "Canned", price: 29, stock: 15, image: "lgr.jpg" },
  { name: "Ligo Sardines Green", category: "Canned", price: 29, stock: 15, image: "lgg.jpg" },
  { name: "Mega Sardines Chili", category: "Canned", price: 31, stock: 15, image: "meg_chi.jpg" },

  // ALCOHOL
  { name: "Hunter's Dry Gin", category: "Alcohol", price: 80, stock: 15, image: "hunt.jpg" },
  { name: "Fundador Light 750ml", category: "Alcohol", price: 450, stock: 6, image: "fund.jpg" },
  { name: "Ginebra San Miguel Gin 350ml", category: "Alcohol", price: 75, stock: 20, image: "gsm.jpg" },
  { name: "Emperador Light Brandy 750ml", category: "Alcohol", price: 150, stock: 12, image: "emp.jpg" },

  // COFFEE & TEA
  { name: "Quaker Oats Instant Sachet", category: "Coffee & Tea", price: 12, stock: 25, image: "qua.jpg" },
  { name: "Bear Brand Powdered Milk Sachet", category: "Coffee & Tea", price: 0, stock: 0, image: "bb.jpg" },
  { name: "Energen Vanilla", category: "Coffee & Tea", price: 10, stock: 0, image: "ene.jpg" },
  { name: "Milo Sachet 24g", category: "Coffee & Tea", price: 12, stock: 40, image: "mil.jpg" },
  { name: "Nescafe Creamy White", category: "Coffee & Tea", price: 9, stock: 50, image: "nes_c.jpg" },
  { name: "Nescafe Original 3in1", category: "Coffee & Tea", price: 8.5, stock: 50, image: "nes_o.jpg" },
  { name: "Kopiko Brown Coffee", category: "Coffee & Tea", price: 9, stock: 50, image: "kop_b.jpg" },
  { name: "Kopiko Blanka 3in1", category: "Coffee & Tea", price: 9, stock: 50, image: "kop.jpg" },
  { name: "Great Taste White 3in1", category: "Coffee & Tea", price: 8, stock: 50, image: "gt.jpg" },

  // BISCUITS
  { name: "Lemon Square Cheese Cupcake", category: "Biscuits", price: 10, stock: 20, image: "lem.jpg" },
  { name: "Choco Mucho Cookie", category: "Biscuits", price: 12, stock: 25, image: "cmc.jpg" },
  { name: "Magic Flakes Choco", category: "Biscuits", price: 8, stock: 35, image: "mf_c.jpg" },
  { name: "Cream-O Vanilla", category: "Biscuits", price: 9, stock: 30, image: "cre.jpg" },
  { name: "Criss Cross Crackers", category: "Biscuits", price: 8, stock: 30, image: "cc.jpg" },
  { name: "Presto Peanut Butter", category: "Biscuits", price: 8, stock: 35, image: "pre.jpg" },
  { name: "Hansel Butter", category: "Biscuits", price: 8, stock: 35, image: "han.jpg" },
  { name: "Rebisco Chocolate Sandwich", category: "Biscuits", price: 8, stock: 35, image: "reb_c.jpg" },
  { name: "Rebisco Crackers", category: "Biscuits", price: 7, stock: 40, image: "reb.jpg" },
  { name: "Fita Crackers", category: "Biscuits", price: 9, stock: 35, image: "fit.jpg" },
  { name: "SkyFlakers Crackers", category: "Biscuits", price: 8, stock: 40, image: "sky.jpg" },

  // CHIPS
  { name: "Ding Dong Mixed Nuts", category: "Chips", price: 18, stock: 20, image: "dd.jpg" },
  { name: "Nagaraya Peanut Garlic", category: "Chips", price: 20, stock: 20, image: "nag.jpg" },
  { name: "Boy Bawang Cornick", category: "Chips", price: 12, stock: 30, image: "boy.jpg" },
  { name: "Cracklings Salt & Vinegar", category: "Chips", price: 10, stock: 25, image: "cra.jpg" },
  { name: "Patata", category: "Chips", price: 12, stock: 20, image: "pat.jpg" },
  { name: "Nova Lick 'n Chips", category: "Chips", price: 25, stock: 15, image: "nov.jpg" },
  { name: "Mr. Chips", category: "Chips", price: 12, stock: 25, image: "mrc.jpg" },
  { name: "Piattos Cheese", category: "Chips", price: 20, stock: 25, image: "pia.jpg" },

  // CONDIMENTS
  { name: "Crispy Fry Breading Mix", category: "Condiments", price: 20, stock: 25, image: "cris.jpg" },
  { name: "Mama Sita Sinigang Mix", category: "Condiments", price: 25, stock: 25, image: "mam.jpg" },
  { name: "Knorr Liquid Seasoning", category: "Condiments", price: 35, stock: 15, image: "kno.jpg" },
  { name: "Ajinomoto Umami Seasoning 50g", category: "Condiments", price: 15, stock: 30, image: "aji.jpg" },
  { name: "Magic Sarap All-In-One Seasoning", category: "Condiments", price: 6, stock: 50, image: "mag.jpg" },
  { name: "Papa Banana Catsup", category: "Condiments", price: 28, stock: 18, image: "pap.jpg" },
  { name: "Silver Swan Vinegar", category: "Condiments", price: 20, stock: 20, image: "ss_v.jpg" },
  { name: "Silver Swan Soy Sauce 350ml", category: "Condiments", price: 22, stock: 20, image: "ss_s.jpg" },
  { name: "Datu Puti Vinegar 350ml", category: "Condiments", price: 20, stock: 20, image: "dp_v.jpg" },
  { name: "Datu Puti Soy Sauce 350ml", category: "Condiments", price: 22, stock: 20, image: "dp_s.jpg" },
  { name: "Mang Tomas Siga Lechon Sauce", category: "Condiments", price: 25, stock: 20, image: "mt.jpg" }
];

// ==========================================
// CREATE UNIQUE PRODUCT ID
// ==========================================

function createProductId(product) {
  const slug = product.name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

  return `default_${slug}`;
}

// ==========================================
// INITIALIZE DEFAULT PRODUCTS
// ==========================================

export async function initializeDefaultProducts() {
  try {
    const productsRef = collection(db, "products");

    const snapshot = await getDocs(productsRef);

    const existingIds = new Set(
      snapshot.docs.map((item) => item.id)
    );

    const batch = writeBatch(db);

    let addedCount = 0;

    for (const product of defaultProducts) {
      const productId = createProductId(product);

      if (existingIds.has(productId)) {
        continue;
      }

      const productRef = doc(productsRef, productId);

      batch.set(productRef, {
        name: product.name,
        category: product.category,
        price: product.price,
        stock: product.stock,
        image: product.image,
        imageUrl: product.image,
        barcode: "",
        isDefault: true,
        createdAt: serverTimestamp(),
        created_at: serverTimestamp()
      });

      addedCount++;
    }

    if (addedCount > 0) {
      await batch.commit();
    }

    console.log("================================");
    console.log("SARI DEFAULT PRODUCTS");
    console.log("================================");
    console.log(`Total default products: ${defaultProducts.length}`);
    console.log(`New products added: ${addedCount}`);
    console.log(`Already existing: ${defaultProducts.length - addedCount}`);
    console.log("Initialization completed!");
    console.log("================================");

    return {
      total: defaultProducts.length,
      added: addedCount,
      existing: defaultProducts.length - addedCount
    };

  } catch (error) {
    console.error("Error initializing default products:", error);
    throw error;
  }
}
