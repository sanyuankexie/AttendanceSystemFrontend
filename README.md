# qiandao2

## Project setup
```
npm ci
```

### Compiles and hot-reloads for development
```
npm run serve
```

### Compiles and minifies for production
```
npm run build
```

### Lints files
```
npm run lint
```

### Development configuration
Use Node.js 22.13+ and Vite. The dev server listens on port 8087.
Set `DEV_PROXY_TARGET` in `.env.local` to override the default API target
(`http://localhost:8088`).

### Browser tests
Run `npm test` with Edge on Windows or install Chromium with `npx playwright install chromium` on other platforms. Playwright uses port 5197 and mocks all attendance API requests.
