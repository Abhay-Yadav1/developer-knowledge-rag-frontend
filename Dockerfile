# Stage 1: Build static React + TypeScript + Tailwind bundle
FROM node:22-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# Vite env vars build-time par bundle mein bake hote hain
ARG VITE_AUTH_SERVER_URL=http://localhost:9000
ARG VITE_CORE_API_URL=http://localhost:8080
ARG VITE_OAUTH_CLIENT_ID=rag-web-client
ARG VITE_OAUTH_REDIRECT_URI=http://localhost:5173/auth/callback

ENV VITE_AUTH_SERVER_URL=$VITE_AUTH_SERVER_URL \
    VITE_CORE_API_URL=$VITE_CORE_API_URL \
    VITE_OAUTH_CLIENT_ID=$VITE_OAUTH_CLIENT_ID \
    VITE_OAUTH_REDIRECT_URI=$VITE_OAUTH_REDIRECT_URI

RUN npm run build

# Stage 2: Serve static bundle via lightweight Nginx
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]