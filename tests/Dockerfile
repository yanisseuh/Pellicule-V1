FROM node:22-alpine
RUN apk add --no-cache chromium font-noto-cjk font-noto-thai && npm install --prefix /runner playwright-core@1.52.0
WORKDIR /runner
COPY tests/browser.cjs .
CMD ["node","browser.cjs"]
