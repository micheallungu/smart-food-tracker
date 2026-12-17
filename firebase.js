// firebase.js - the only file that talks to Firebase.
// Loaded in the browser as an ES module (no npm or bundler needed).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  deleteUser,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  deleteField,
  getDocsFromServer,
  writeBatch,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// These values identify your project. They are not secret.
// Your data is protected by the Firestore security rules, not by hiding this.
const firebaseConfig = {
  apiKey: "AIzaSyCrU3b_YpiWY2PPjrQfQQ0L2ndBQ3zs4fQ",
  authDomain: "sanguine-anthem-512507-s4.firebaseapp.com",
  projectId: "sanguine-anthem-512507-s4",
  storageBucket: "sanguine-anthem-512507-s4.firebasestorage.app",
  messagingSenderId: "745906629968",
  appId: "1:745906629968:web:ffd3406d69d4600db09055",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Configure Firestore with its persistent local cache.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

// ---------- Accounts ----------
export async function signUp(email, password) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await sendEmailVerification(cred.user);
  return cred.user;
}
export const logIn = (email, password) =>
  signInWithEmailAndPassword(auth, email, password);
export const resetPassword = (email) => sendPasswordResetEmail(auth, email);
export const logOut = () => signOut(auth);
export const watchAuth = (callback, onError) =>
  onAuthStateChanged(auth, callback, onError);

// ---------- Food items: stored at users/{uid}/items/{itemId} ----------
const itemsRef = (uid) => collection(db, "users", uid, "items");

// expiryDate must be text like "2026-11-10" so sorting by date works.
export function listenToItems(uid, callback, onError) {
  const q = query(itemsRef(uid), orderBy("expiryDate", "asc"));
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => callback(
      snap.docs.map((d) => ({ id: d.id, ...d.data() })),
      { fromCache: snap.metadata.fromCache, hasPendingWrites: snap.metadata.hasPendingWrites }
    ),
    onError
  );
}

export function addItem(uid, item) {
  const itemRef = doc(itemsRef(uid));
  const document = {
    foodItem: item.foodItem,
    quantity: item.quantity ?? "",
    expiryDate: String(item.expiryDate ?? ""),
    category: item.category ?? "Other",
    storageLocation: item.storageLocation ?? "fridge",
    storageNotes: item.storageNotes ?? "",
    status: item.status ?? "active",
    createdAt: serverTimestamp(),
  };
  if (Number.isFinite(item.cost)) document.cost = item.cost;
  if (item.closedAt) document.closedAt = item.closedAt;
  const committed = setDoc(itemRef, document);
  return { id: itemRef.id, committed };
}

export function addItems(uid, items) {
  const batch = writeBatch(db);
  const itemRefs = items.map(() => doc(itemsRef(uid)));
  itemRefs.forEach((itemRef, index) => {
    const item = items[index];
    batch.set(itemRef, {
      foodItem: item.foodItem,
      quantity: item.quantity ?? "",
      expiryDate: String(item.expiryDate ?? ""),
      category: item.category ?? "Other",
      storageLocation: item.storageLocation ?? "fridge",
      storageNotes: item.storageNotes ?? "",
      status: item.status ?? "active",
      createdAt: serverTimestamp(),
      ...(Number.isFinite(item.cost) ? { cost: item.cost } : {}),
    });
  });
  return { ids: itemRefs.map(itemRef => itemRef.id), committed: batch.commit() };
}

export const updateItem = (uid, id, changes) => {
  const update = { ...changes };
  if (changes.expiryDate !== undefined) update.expiryDate = String(changes.expiryDate);
  if (Object.hasOwn(changes, "cost")) {
    if (Number.isFinite(changes.cost)) update.cost = changes.cost;
    else {
      delete update.cost;
      update.cost = deleteField();
    }
  }
  return updateDoc(doc(db, "users", uid, "items", id), update);
};

export const deleteItem = (uid, id) =>
  deleteDoc(doc(db, "users", uid, "items", id));

export async function deleteAccount() {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in again before deleting your account.");
  if (!globalThis.navigator?.onLine) {
    throw new Error("Connect to the internet before deleting your account.");
  }

  const snapshot = await getDocsFromServer(itemsRef(user.uid));
  await Promise.all(snapshot.docs.map((item) => deleteDoc(item.ref)));
  await deleteUser(user);
}