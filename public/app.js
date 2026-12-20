const $ = (id) => document.getElementById(id);
const sendButton = $("sendButton");
const emergencyButton = $("emergencyButton");
const connectButton = $("connectButton");
const statusEl = $("status");
const logoutButton = $("logoutButton");
const chatSection = $("chatSection");
const chatMessages = $("chatMessages");
let chatPollTimer = null;

const saved = {
  userId: localStorage.getItem("missyou_user_id") || crypto.randomUUID(),
  pairCode: localStorage.getItem("missyou_pair_code") || "",
  displayName: localStorage.getItem("missyou_name") || ""
};
localStorage.setItem("missyou_user_id", saved.userId);
$("pairCode").value = saved.pairCode;
$("displayName").value = saved.displayName;
$("notificationMessage").value = localStorage.getItem("missyou_message") || "";
$("notificationMessage").addEventListener("input", () => {
  localStorage.setItem("missyou_message", $("notificationMessage").value);
});

function status(message) { statusEl.textContent = message; }

function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function renderMessages(messages) {
  chatMessages.replaceChildren();
  if (!messages.length) {
    const empty = document.createElement("p");
    empty.className = "chat-empty";
    empty.textContent = "No messages yet. Send the first one ♡";
    chatMessages.appendChild(empty);
    return;
  }
  for (const item of messages) {
    const bubble = document.createElement("article");
    const mine = item.sender_user_id === saved.userId;
    bubble.className = `chat-message ${mine ? "mine" : "theirs"}${item.is_emergency ? " emergency" : ""}`;
    const meta = document.createElement("div");
    meta.className = "chat-meta";
    const sender = document.createElement("span");
    sender.textContent = mine ? "You" : (item.sender_name || "Your friend");
    const time = document.createElement("time");
    time.dateTime = new Date(Number(item.created_at)).toISOString();
    time.textContent = new Date(Number(item.created_at)).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    meta.append(sender, time);
    const body = document.createElement("p");
    body.className = "chat-body";
    body.textContent = item.is_emergency ? `🚨 ${item.body}` : item.body;
    bubble.append(meta, body);
    chatMessages.appendChild(bubble);
  }
}

async function refreshChat() {
  if (!saved.pairCode) return;
  try {
    const response = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({ pairCode: saved.pairCode, userId: saved.userId })
    });
    if (!response.ok) return;
    const result = await response.json();
    renderMessages(result.messages || []);
  } catch (error) {
    console.warn("Chat refresh failed:", error);
  }
}

function startChat() {
  chatSection.hidden = false;
  refreshChat();
  if (chatPollTimer) clearInterval(chatPollTimer);
  chatPollTimer = setInterval(refreshChat, 3000);
}

async function connect() {
  const displayName = $("displayName").value.trim();
  const pairCode = $("pairCode").value.trim();

  if (!displayName || !pairCode) {
    status("Add your name and shared secret code first ♡");
    return;
  }
  if (pairCode.length < 12) {
    status("Make your shared code at least 12 characters, please.");
    return;
  }
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    status("This browser doesn't support web push notifications.");
    return;
  }
  if (isIOS() && !window.matchMedia("(display-mode: standalone)").matches && !navigator.standalone) {
    status("On iPhone: first tap Share → Add to Home Screen, open that new icon, then connect.");
    return;
  }

  connectButton.disabled = true;
  status("Connecting your tiny hotline…");
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") throw new Error("Notifications are blocked. Allow them in iPhone Settings.");
    const registration = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;

    const configRes = await fetch("/api/config");
    if (!configRes.ok) throw new Error("Couldn't load notification settings.");
    const { publicKey } = await configRes.json();

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey)
      });
    }

    const response = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pairCode, userId: saved.userId, displayName, subscription
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Couldn't connect.");
    localStorage.setItem("missyou_pair_code", pairCode);
    localStorage.setItem("missyou_name", displayName);
    saved.pairCode = pairCode;
    saved.displayName = displayName;
    sendButton.disabled = false;
    emergencyButton.disabled = false;
    status("You're connected! Now go bully your friend affectionately ♡");
    logoutButton.hidden = false;
    startChat();
  } catch (error) {
    status(error.message || "Something went wrong. Try again.");
  } finally {
    connectButton.disabled = false;
  }
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from([...raw].map(char => char.charCodeAt(0)));
}

async function sendPing() {
  status("Launching the friendship emergency…");
  try {
    const response = await fetch("/api/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pairCode: saved.pairCode,
        userId: saved.userId,
        message: $("notificationMessage").value.trim()
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Couldn't send it.");
    status("MESSAGE SENT. Your friend has been summoned. 😌");
    refreshChat();
  } catch (error) {
    status(error.message || "Couldn't send the notification.");
  }
}

async function sendEmergency() {
  status("Sending the emergency alert…");
  try {
    const response = await fetch("/api/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pairCode: saved.pairCode,
        userId: saved.userId,
        emergency: true
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Couldn't send the emergency alert.");
    status("🚨 EMERGENCY ALERT SENT. Please contact your friend now.");
    refreshChat();
  } catch (error) {
    status(error.message || "Couldn't send the emergency alert.");
  }
}

async function restoreSession() {
  if (!saved.pairCode || !saved.displayName) return;
  logoutButton.hidden = false;
  if (Notification.permission !== "granted") {
    status("Your details are saved. Tap Connect this iPhone to enable notifications.");
    return;
  }
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
  try {
    const registration = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      status("Your details are saved. Tap Connect this iPhone to restore notifications.");
      return;
    }
    const response = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pairCode: saved.pairCode, userId: saved.userId,
        displayName: saved.displayName, subscription
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Couldn't restore connection.");
    sendButton.disabled = false;
    emergencyButton.disabled = false;
    status("Welcome back! You're still connected ♡");
    startChat();
  } catch (error) {
    status(error.message || "Couldn't restore your connection. Tap Connect this iPhone.");
  }
}

async function logout() {
  logoutButton.disabled = true;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = registration ? await registration.pushManager.getSubscription() : null;
    if (subscription && saved.pairCode) {
      await fetch("/api/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pairCode: saved.pairCode, userId: saved.userId, endpoint: subscription.endpoint })
      });
      await subscription.unsubscribe();
    }
  } catch (error) {
    console.error("Logout cleanup failed:", error);
  }
  localStorage.removeItem("missyou_user_id");
  localStorage.removeItem("missyou_pair_code");
  localStorage.removeItem("missyou_name");
  saved.userId = crypto.randomUUID();
  saved.pairCode = "";
  saved.displayName = "";
  localStorage.setItem("missyou_user_id", saved.userId);
  $("pairCode").value = "";
  $("displayName").value = "";
  sendButton.disabled = true;
  emergencyButton.disabled = true;
  logoutButton.hidden = true;
  chatSection.hidden = true;
  if (chatPollTimer) clearInterval(chatPollTimer);
  chatPollTimer = null;
  chatMessages.replaceChildren();
  logoutButton.disabled = false;
  status("Logged out. Your saved details have been cleared.");
}

connectButton.addEventListener("click", connect);
sendButton.addEventListener("click", sendPing);
emergencyButton.addEventListener("click", sendEmergency);
logoutButton.addEventListener("click", logout);
restoreSession();
