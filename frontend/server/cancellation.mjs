// Exact statement descriptors and independently checked provider help articles.
const providers = new Map([
  ["SPOTIFY", {
    name: "Spotify", url: "https://support.spotify.com/se/article/cancel-premium/",
    description: "Open Manage your plan in your Spotify account and choose Cancel subscription.",
    partner: "If a billing partner charges you, contact them to cancel.",
  }],
  ["NETFLIX.COM", {
    name: "Netflix", url: "https://help.netflix.com/sv/node/407",
    description: "Open Manage your membership in Netflix and follow the steps to confirm cancellation.",
    partner: "If the cancellation option is missing, check your account for your billing partner.",
  }],
  ["MAX.COM", {
    name: "HBO Max", url: "https://help.hbomax.com/se-sv/answer/detail/000002526",
    description: "Check who bills you in your HBO Max subscription settings, then follow that provider’s instructions.",
    partner: "If another company bills you, cancel through that company.",
  }],
  ["STRAVA", {
    name: "Strava", url: "https://support.strava.com/en-us/articles/15401936-how-do-i-cancel-my-subscription",
    description: "Use Strava’s guide to cancel on the platform where you originally subscribed.",
    partner: "If you subscribed through Apple or Google Play, manage the subscription there.",
  }],
  ["GOOGLE *GOOGLE ONE", {
    name: "Google One", url: "https://support.google.com/googleone/answer/9056360?hl=sv-se",
    description: "Open the Google One settings and choose Cancel membership.",
    partner: "If you subscribed through Apple, manage the subscription through the App Store.",
  }],
  ["NOTION LABS", {
    name: "Notion", url: "https://www.notion.com/help/upgrade-or-downgrade-your-plan",
    description: "In your workspace settings, open Billing and choose Change plan.",
    partner: "If you purchased through an app store, cancel through that store.",
  }],
]);

export function cancellationProvider(merchant) {
  return typeof merchant === "string" ? providers.get(merchant.trim().toUpperCase()) : undefined;
}

export function verifiedCancellation(provider, answer) {
  const expected = new URL(provider.url);
  const cleanPath = (path) => path.replace(/\/$/, "");
  const urls = typeof answer === "string" ? answer.match(/https:\/\/[^\s<>()[\]{}"']+/gi) ?? [] : [];
  for (const candidate of urls) {
    try {
      const url = new URL(candidate.replace(/[.,;!?]+$/, ""));
      if (!url.username && !url.password && url.origin === expected.origin &&
          cleanPath(url.pathname) === cleanPath(expected.pathname)) {
        return { ...provider }; // Serve the trusted URL, including its locale, without model-provided query parameters.
      }
    } catch {
      // An invalid candidate is never returned to the browser.
    }
  }
  return null;
}
