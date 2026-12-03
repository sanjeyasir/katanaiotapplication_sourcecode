import { initializeApp, getApps, deleteApp } from "firebase/app";
import {
  getAuth,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  signOut
} from "firebase/auth";
import {
  collection,
  doc,
  getDocs,
  setDoc,
  addDoc,
  deleteDoc,
  query,
  where
} from "firebase/firestore";
import { auth, db, firebaseConfig } from "./firebase/config";
import { API_BASE_URL, getSLSTDate } from "./cutterService";

export const SUPER_ADMIN_EMAIL = "admin@gmail.com";

export const AVAILABLE_ROLES = [
  "Plant Administrator",
  "Production Manager",
  "Maintenance Engineer",
  "Quality Supervisor",
  "Machine Operator"
];

export const AVAILABLE_MODULES = [
  { key: "cutter", label: "Toyo Cutter IoT" },
  { key: "rubber", label: "Rubber IoT (Upcoming)" }
];

export function isSuperAdminUser(user) {
  const email = (user?.email || "").trim().toLowerCase();
  return email === SUPER_ADMIN_EMAIL;
}

async function getAuthHeaders() {
  const user = auth.currentUser;
  if (!user) throw new Error("You must be signed in as admin@gmail.com.");
  const token = await user.getIdToken();
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`
  };
}

/**
 * Safely parse JSON response; returns null if the backend returned HTML/404 (e.g. functions not yet deployed)
 */
async function tryParseJson(res) {
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchAllUsers() {
  // 1. Try Cloud Functions Admin API first (returns merged Firebase Auth + Firestore list)
  try {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/api/admin/users`, { headers });
    const data = await tryParseJson(res);
    if (res.ok && data?.success && Array.isArray(data.users)) {
      return data.users;
    }
  } catch (e) {
    // Fall through to Firestore direct read
  }

  // 2. Fallback: Read directly from Firestore `users` collection
  const snap = await getDocs(collection(db, "users"));
  const list = [];
  snap.forEach((d) => {
    const u = d.data();
    const isSuper = (u.email || "").toLowerCase() === SUPER_ADMIN_EMAIL;
    list.push({
      uid: d.id,
      email: u.email || "",
      displayName: u.displayName || (u.email ? u.email.split("@")[0] : "User"),
      role: u.role || (isSuper ? "Plant Administrator" : "Machine Operator"),
      allowedModules: Array.isArray(u.allowedModules) && u.allowedModules.length > 0
        ? u.allowedModules
        : ["cutter", "rubber"],
      status: u.status || "active",
      requirePasswordChange: !!u.requirePasswordChange,
      createdAt: u.createdAt || ""
    });
  });

  // Ensure signed-in super admin appears in the list even on first run
  const current = auth.currentUser;
  if (current && !list.some((u) => u.uid === current.uid || (u.email || "").toLowerCase() === SUPER_ADMIN_EMAIL)) {
    const slst = getSLSTDate();
    const adminProfile = {
      uid: current.uid,
      email: current.email || SUPER_ADMIN_EMAIL,
      displayName: current.displayName || "Super Admin",
      role: "Plant Administrator",
      allowedModules: ["cutter", "rubber"],
      status: "active",
      requirePasswordChange: false,
      createdAt: slst.iso
    };
    await setDoc(doc(db, "users", current.uid), adminProfile, { merge: true }).catch(() => {});
    list.unshift(adminProfile);
  }

  return list;
}

export async function createUserAccount({ email, password, displayName, role, allowedModules }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanPassword = String(password || "").trim();
  const cleanName = String(displayName || "").trim() || cleanEmail.split("@")[0];
  const cleanRole = String(role || "Machine Operator").trim();
  const modules = Array.isArray(allowedModules) && allowedModules.length > 0 ? allowedModules : ["cutter"];

  if (!cleanEmail || !cleanEmail.includes("@")) {
    throw new Error("A valid email address is required.");
  }
  if (cleanPassword.length < 6) {
    throw new Error("Default password must be at least 6 characters.");
  }

  // 1. Try Cloud Functions Admin API first
  try {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/api/admin/users`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        email: cleanEmail,
        password: cleanPassword,
        displayName: cleanName,
        role: cleanRole,
        allowedModules: modules
      })
    });
    const data = await tryParseJson(res);
    if (data) {
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to create user account.");
      }
      return data;
    }
  } catch (err) {
    // Re-throw real validation/conflict errors from API; fall back only when route is 404/unavailable
    if (err.message && !err.message.includes("Failed to fetch")) {
      throw err;
    }
  }

  // 2. Fallback: Create Firebase Auth account using an isolated secondary Firebase App
  // so admin@gmail.com remains signed in on the main session.
  const secondaryName = `AdminUserCreator_${Date.now()}`;
  const secondaryApp =
    getApps().find((a) => a.name === secondaryName) ||
    initializeApp(firebaseConfig, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);

  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, cleanPassword);
    await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
    const newUid = cred.user.uid;
    await signOut(secondaryAuth).catch(() => {});

    const slst = getSLSTDate();
    const profile = {
      uid: newUid,
      email: cleanEmail,
      displayName: cleanName,
      role: cleanRole,
      allowedModules: modules,
      status: "active",
      requirePasswordChange: true,
      createdAt: slst.iso,
      createdAtFormatted: slst.formatted,
      createdBy: auth.currentUser?.email || SUPER_ADMIN_EMAIL
    };

    await setDoc(doc(db, "users", newUid), profile, { merge: true });
    return {
      success: true,
      message: `User account "${cleanEmail}" created successfully with role "${cleanRole}".`,
      user: profile
    };
  } finally {
    await deleteApp(secondaryApp).catch(() => {});
  }
}

export async function updateUserAccess(uid, updates) {
  // 1. Try Cloud Functions Admin API first
  try {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/api/admin/users/${encodeURIComponent(uid)}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify(updates)
    });
    const data = await tryParseJson(res);
    if (data) {
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to update user access.");
      }
      return data;
    }
  } catch (err) {
    if (err.message && !err.message.includes("Failed to fetch")) {
      throw err;
    }
  }

  // 2. Fallback: Update Firestore `users/{uid}` directly
  const slst = getSLSTDate();
  await setDoc(
    doc(db, "users", uid),
    {
      ...updates,
      updatedAt: slst.iso,
      updatedBy: auth.currentUser?.email || SUPER_ADMIN_EMAIL
    },
    { merge: true }
  );
  return { success: true, uid, updates };
}

export async function adminResetUserPassword(uid, newPassword, requestId = null, email = "") {
  // 1. Try Cloud Functions Admin API first (sets direct temporary password via Admin SDK)
  try {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/api/admin/users/${encodeURIComponent(uid)}/reset-password`, {
      method: "POST",
      headers,
      body: JSON.stringify({ newPassword, requestId })
    });
    const data = await tryParseJson(res);
    if (data) {
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to reset user password.");
      }
      return data;
    }
  } catch (err) {
    if (err.message && !err.message.includes("Failed to fetch")) {
      throw err;
    }
  }

  // 2. Fallback when Cloud Functions endpoint is not deployed yet:
  // Send official Firebase password reset email and mark request approved in Firestore
  if (!email) {
    throw new Error("Cloud Functions backend is not deployed yet. Please use 'Send Reset Email' or deploy functions.");
  }
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
  const slst = getSLSTDate();
  if (uid) {
    await setDoc(
      doc(db, "users", uid),
      {
        requirePasswordChange: true,
        passwordResetAt: slst.iso,
        passwordResetBy: auth.currentUser?.email || SUPER_ADMIN_EMAIL
      },
      { merge: true }
    ).catch(() => {});
  }
  if (requestId) {
    await setDoc(
      doc(db, "password_resets", requestId),
      {
        status: "approved",
        approvedAt: slst.iso,
        approvedBy: auth.currentUser?.email || SUPER_ADMIN_EMAIL
      },
      { merge: true }
    ).catch(() => {});
  }
  return {
    success: true,
    message: `Password reset email sent to ${email} via Firebase Auth.`
  };
}

export async function sendFirebaseResetLink(email) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail) throw new Error("Email address is required.");
  await sendPasswordResetEmail(auth, cleanEmail);
  return true;
}

export async function submitPasswordResetRequest(email) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@")) {
    throw new Error("Please enter a valid email address.");
  }
  const slst = getSLSTDate();
  await addDoc(collection(db, "password_resets"), {
    email: cleanEmail,
    status: "pending",
    createdAt: slst.iso,
    createdAtFormatted: slst.formatted
  });
  return true;
}

export async function fetchPendingPasswordResets() {
  const q = query(collection(db, "password_resets"), where("status", "==", "pending"));
  const snap = await getDocs(q);
  const list = [];
  snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
  list.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  return list;
}

export async function dismissPasswordResetRequest(requestId) {
  await deleteDoc(doc(db, "password_resets", requestId));
  return true;
}
