const config = {
  github: {
    token: import.meta.env.VITE_GITHUB_TOKEN,
    owner: 'ocascantem',
    repo: 'wallpapers',
    path: 'lista',
    baseUrl: 'https://cdn.jsdelivr.net/gh/ocascantem/wallpapers/lista'
  }
};

if (!config.github.token) {
  console.warn('Token de GitHub no encontrado en variables de entorno');
}

export default config;