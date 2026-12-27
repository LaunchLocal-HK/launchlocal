export default {
  async headers() {
    return [
      "/agent-manifest.json",
      "/launchlocal.network.json",
      "/links.json",
    ].map((source) => ({
      source,
      headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
    }));
  },
};
