const api = {
  async get(url, config) {
    window.observed.api.push({ url, config });
    if (url !== '/api/artists/artists/' || config.params.user !== window.scenario.user.id) {
      window.observed.unexpected.push(url);
      throw new Error('Unexpected synthetic API request');
    }
    if (window.scenario.lookupError) throw new Error('Synthetic lookup failure');
    return { data: window.scenario.artists ?? [] };
  },
};
export default function useAxios() { return api; }
