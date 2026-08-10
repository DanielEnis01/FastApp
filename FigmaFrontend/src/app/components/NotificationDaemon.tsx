import { useEffect, useState } from "react";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db } from "../../firebase";

interface Interview {
  id: string;
  company: string;
  role: string;
  deadline: string;
}

export function NotificationDaemon({ userEmail }: { userEmail: string }) {
  const [interviews, setInterviews] = useState<Interview[]>([]);

  useEffect(() => {
    if (!userEmail) return;
    const q = query(collection(db, "interviews"), where("userEmail", "==", userEmail));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data: Interview[] = [];
      snapshot.forEach(doc => data.push({ id: doc.id, ...doc.data() } as Interview));
      setInterviews(data);
    });
    return () => unsubscribe();
  }, [userEmail]);

  useEffect(() => {
    // Run immediately, then every 60 seconds
    const checkAlerts = () => {
      const alertsEnabled = localStorage.getItem(`interviewAlerts_${userEmail}`) !== "false";
      if (!alertsEnabled || !("Notification" in window) || Notification.permission !== "granted") return;

      const timingPref = localStorage.getItem(`alertTiming_${userEmail}`) || "1h";
      let offsetMs = 60 * 60 * 1000;
      if (timingPref === "30m") offsetMs = 30 * 60 * 1000;
      if (timingPref === "5h") offsetMs = 5 * 60 * 60 * 1000;
      if (timingPref === "24h") offsetMs = 24 * 60 * 60 * 1000;

      const now = Date.now();

      interviews.forEach((interview) => {
        if (!interview.deadline) return;
        const d = new Date(interview.deadline).getTime();
        if (isNaN(d)) return;
        
        const timeUntil = d - now;
        
        // If interview is in the future and within the alert window
        if (timeUntil > 0 && timeUntil <= offsetMs) {
          const notifiedKey = `notified_${interview.id}_${timingPref}`;
          if (!localStorage.getItem(notifiedKey)) {
            new Notification(`Upcoming Interview: ${interview.company}`, {
              body: `Your interview for ${interview.role || "the role"} is starting soon!`,
            });
            localStorage.setItem(notifiedKey, "true");
          }
        }
      });
    };

    checkAlerts();
    const interval = setInterval(checkAlerts, 60000);
    return () => clearInterval(interval);
  }, [interviews, userEmail]);

  return null; // This component runs silently in the background
}
