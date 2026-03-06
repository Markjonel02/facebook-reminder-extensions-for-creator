// FB Grow — Background Service Worker

chrome.runtime.onInstalled.addListener(() => {
  console.log("FB Grow extension installed.");
  // Set a daily check alarm
  chrome.alarms.create("dailyCheck", { periodInMinutes: 60 });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "dailyCheck") {
    checkUpcomingReminders();
  } else if (alarm.name.startsWith("reminder_")) {
    const id = alarm.name.replace("reminder_", "");
    chrome.storage.local.get(["reminders"], (result) => {
      const reminders = result.reminders || [];
      const reminder = reminders.find((r) => r.id === id);
      if (reminder) {
        chrome.notifications.create(`notif_${id}`, {
          type: "basic",
          iconUrl: "icons/icon48.png",
          title: "📣 Time to Post on Facebook!",
          message: reminder.label || "Your scheduled post time is now!",
          priority: 2,
        });
        // Mark as fired
        const updated = reminders.map((r) =>
          r.id === id ? { ...r, fired: true } : r
        );
        chrome.storage.local.set({ reminders: updated });
      }
    });
  }
});

function checkUpcomingReminders() {
  chrome.storage.local.get(["reminders"], (result) => {
    const reminders = result.reminders || [];
    const now = Date.now();
    reminders.forEach((r) => {
      if (!r.fired && r.timestamp) {
        const timeUntil = r.timestamp - now;
        if (timeUntil > 0 && timeUntil <= 60 * 60 * 1000) {
          // Within next hour
          chrome.alarms.create(`reminder_${r.id}`, {
            when: r.timestamp,
          });
        }
      }
    });
  });
}

chrome.notifications.onClicked.addListener((notifId) => {
  chrome.tabs.create({ url: "https://www.facebook.com" });
});
