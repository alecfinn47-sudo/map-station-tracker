require("dotenv").config();
const { App } = require("@slack/bolt");

const app = new App({
  token: process.env.SLACK_BOT_TOKEN,
  signingSecret: process.env.SLACK_SIGNING_SECRET,
  socketMode: true,
  appToken: process.env.SLACK_APP_TOKEN,
});

const CHANNEL_ID = process.env.SLACK_CHANNEL_ID;

const stations = {
  station_1: { name: "Map Station 1", inUse: false, user: null, timer: null },
  station_2: { name: "Map Station 2", inUse: false, user: null, timer: null },
  station_3: { name: "Map Station 3", inUse: false, user: null, timer: null },
  station_4: { name: "Map Station 4", inUse: false, user: null, timer: null },
  station_5: { name: "Map Station 5", inUse: false, user: null, timer: null },
};

let boardTs = null;

function buildBlocks() {
  return [
    {
      type: "header",
      text: {
        type: "plain_text",
        text: "Map Station Tracker",
      },
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: "Click a station when you log in. Click it again when you log out.",
      },
    },
    {
      type: "actions",
      elements: Object.entries(stations).map(([id, station]) => ({
        type: "button",
        text: {
          type: "plain_text",
          text: station.inUse
            ? `🔴 ${station.name}`
            : `🟢 ${station.name}`,
        },
        style: station.inUse ? "danger" : "primary",
        action_id: "toggle_station",
        value: id,
      })),
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: Object.values(stations)
          .map((s) =>
            s.inUse
              ? `🔴 *${s.name}:* In use by <@${s.user}>`
              : `🟢 *${s.name}:* Available`
          )
          .join("\n"),
      },
    },
  ];
}

async function updateBoard(client) {
  if (!boardTs) return;

  await client.chat.update({
    channel: CHANNEL_ID,
    ts: boardTs,
    text: "Map Station Tracker",
    blocks: buildBlocks(),
  });
}

app.command("/mapstations", async ({ ack, client }) => {
  await ack();

  const result = await client.chat.postMessage({
    channel: CHANNEL_ID,
    text: "Map Station Tracker",
    blocks: buildBlocks(),
  });

  boardTs = result.ts;
});

app.action("toggle_station", async ({ ack, body, action, client }) => {
  await ack();

  const stationId = action.value;
  const station = stations[stationId];
  const userId = body.user.id;

  if (!station.inUse) {
    station.inUse = true;
    station.user = userId;

    station.timer = setTimeout(async () => {
      if (station.inUse && station.user === userId) {
        await client.chat.postMessage({
          channel: userId,
          text: `Hey <@${userId}> — double check if you're still logged into ${station.name}. If you're done, please release it on the Map Station Tracker.`,
        });
      }
    }, 15 * 60 * 1000);
  } else {
    if (station.user !== userId) {
      await client.chat.postEphemeral({
        channel: CHANNEL_ID,
        user: userId,
        text: `${station.name} is currently being used by <@${station.user}>.`,
      });
      return;
    }

    station.inUse = false;
    station.user = null;

    if (station.timer) {
      clearTimeout(station.timer);
      station.timer = null;
    }
  }

  await updateBoard(client);
});

(async () => {
  await app.start(process.env.PORT || 3000);
  console.log("Map Station Tracker is running.");
})();
