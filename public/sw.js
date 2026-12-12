self.addEventListener("push", (event) => {
  let dados = {};
  try {
    dados = event.data ? event.data.json() : {};
  } catch {
    dados = { title: "Barbearia", body: event.data ? event.data.text() : "" };
  }

  event.waitUntil(
    self.registration.showNotification(dados.title || "Barbearia", {
      body: dados.body || "",
      tag: dados.tag || undefined,
      data: { url: dados.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(event.notification.data?.url || "/"));
});
