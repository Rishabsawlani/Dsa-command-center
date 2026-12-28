self.onpush = (e) =>
  e.waitUntil(
    self.registration.showNotification("DSA Command Center", {
      body: e.data.text() + " problems ready for revision",
      tag: "daily",
    }),
  );
self.onnotificationclick = (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow("/"));
};
