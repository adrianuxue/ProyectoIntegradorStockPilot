# Guía para desplegar tu proyecto en el EC2 compartido (React \+ Spring Boot)

Esta guía es para dejar tu repo **listo antes** de que lo conectemos a Jenkins. Si todo lo de aquí está en tu repo, el despliegue en la nube toma unos minutos; si no, nos atoramos en el servidor.

> Resumen: agrega a tu repo 2 Dockerfiles, 1 `nginx.conf`, 1 `docker-compose.yml`, 1 `Jenkinsfile`, 1 `.env.example`, ajusta 4 cosas del código, crea las ramas `develop`, `test` y `prod`, y mándame los datos del final.

---

## 1\. Cómo funciona el servidor (para que entiendas las reglas)

```
Internet ──HTTPS──► Nginx proxy (80/443, un solo certificado para todos)
                      ├─ <proyecto>.elias-mb.duckdns.org       → <proyecto>-prod-frontend:80
                      └─ <proyecto>-test.elias-mb.duckdns.org  → <proyecto>-test-frontend:80
                                     │ (red interna "app" de tu proyecto)
                                     └─ /api  →  backend:8080
                                                   │ (red "db-net")
                                                   └─ mysql-compartida:3306
                                                       bases <proyecto>_test y <proyecto>_prod
Jenkins (8080) → un job Multibranch por proyecto: rama test despliega test, rama prod despliega prod
```

Reglas que pide el profe y que **tu compose debe respetar**:

- **Ningún contenedor publica puertos** (`ports:` prohibido). Se llega solo por el proxy HTTPS.  
- **No traes tu propia MySQL**: se usa la compartida (ya existe), con una base y un usuario para cada entorno.  
- Los secretos **no van en el repo**: van en un `.env` que guardamos como credencial de Jenkins.  
- Flujo de ramas: `main` (subida inicial) → `develop` —\[PR\]→ `test` —\[PR\]→ `prod`. Nunca commits directos a test o prod.  
- La instancia tiene **2 GB de RAM** para 3 proyectos × 2 entornos: el backend **debe** limitar memoria (`-Xmx256m`, ya viene en el Dockerfile de abajo).

En toda la guía, cambia **`<proyecto>`** por un nombre corto, en minúsculas y sin espacios (ej. `ecomarket`). Se usa para contenedores, imágenes, bases y subdominios. Tiene que ser distinto en cada proyecto.

---

## 2\. Estructura del repo esperada

```
tu-repo/
├── backend/            ← proyecto Spring Boot (pom.xml aquí)
│   └── Dockerfile
├── frontend/           ← proyecto React + Vite (package.json aquí)
│   ├── Dockerfile
│   └── nginx.conf
├── db/
│   └── init.sql        ← esquema + datos semilla (opcional, ver 4.4)
├── docker-compose.yml
├── Jenkinsfile
├── .env.example
└── .gitignore          ← debe incluir .env
```

> Si tu front y tu back están en **repos separados**, avísame antes. Se puede, pero cambia el Jenkinsfile. Lo más fácil es juntarlos en un repo con estas dos carpetas.

---

## 3\. Archivos a agregar (cópialos y cambia `<proyecto>`)

### 3.1 `backend/Dockerfile`

Si usas **Java 21**, cambia los dos `17` por `21` (aquí y en el Jenkinsfile).

```dockerfile
# ---------- Etapa 1: compilar con Maven ----------
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B dependency:go-offline
COPY src ./src
# Los tests se corren en una etapa propia del Jenkinsfile
RUN mvn -B package -DskipTests

# ---------- Etapa 2: imagen ligera solo con el JRE ----------
FROM eclipse-temurin:17-jre-jammy
WORKDIR /app
RUN useradd --system --uid 1001 spring
USER spring
COPY --from=build /app/target/*.jar app.jar
# Límite de memoria: OBLIGATORIO (servidor de 2 GB compartido)
ENV JAVA_OPTS="-Xmx256m -Xms128m" \
    TZ=America/Mexico_City
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
```

&nbsp;

> Si usas el Maven Wrapper (`mvnw`) da igual: el Dockerfile usa la imagen de Maven.

### 3.2 `frontend/Dockerfile`

```dockerfile
# ---------- Etapa 1: build de Vite ----------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---------- Etapa 2: Nginx sirviendo los estáticos ----------
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
```

&nbsp;

> Necesitas `package-lock.json` en el repo (`npm ci` falla sin él). Si tu build sale en otra carpeta que no sea `dist`, cámbiala.

### 3.3 `frontend/nginx.conf`

Hace de proxy de `/api` y Swagger hacia el backend y sirve la SPA. Si tu frontend es **PWA**, el bloque marcado es importante.

```nginx
# Detrás del proxy HTTPS conserva X-Forwarded-Proto=https; en local usa el propio.
map $http_x_forwarded_proto $proto_reenviado {
    default $http_x_forwarded_proto;
    ""      $scheme;
}

server {
    listen 80;
    server_name _;
    root /usr/share/nginx/html;
    index index.html;

    client_max_body_size 5m;   # súbelo si subes archivos más grandes

    gzip on;
    gzip_types text/css application/javascript application/json image/svg+xml application/manifest+json;

    # API -> backend (red interna de Docker). Ajusta "/api/" si tus rutas empiezan distinto.
    location /api/ {
        proxy_pass http://backend:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $proto_reenviado;
    }

    # Swagger (si usas springdoc)
    location ~ ^/(swagger-ui|swagger-ui\.html|v3/api-docs) {
        proxy_pass http://backend:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $proto_reenviado;
    }

    # ===== PWA: estos archivos NUNCA se cachean, o los usuarios se quedan con versiones viejas =====
    location = /sw.js                { add_header Cache-Control "no-cache"; try_files $uri =404; }
    location = /registerSW.js        { add_header Cache-Control "no-cache"; try_files $uri =404; }
    location = /manifest.webmanifest { add_header Cache-Control "no-cache"; default_type application/manifest+json; try_files $uri =404; }
    location = /index.html           { add_header Cache-Control "no-cache"; }

    # Archivos con hash de Vite: caché larga
    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # SPA: cualquier ruta de React Router devuelve index.html
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

&nbsp;

### 3.4 `docker-compose.yml` (raíz)

```yaml
# Sin "ports": nada se publica en el host. El proxy HTTPS entra por proxy-net.
services:
  backend:
    build: ./backend
    image: <proyecto>-backend:${APP_ENV:?Define APP_ENV (test o prod)}
    container_name: <proyecto>-${APP_ENV}-backend
    restart: unless-stopped
    environment:
      DB_HOST: ${DB_HOST}
      DB_PORT: ${DB_PORT:-3306}
      DB_NAME: ${DB_NAME}
      DB_USER: ${DB_USER}
      DB_PASSWORD: ${DB_PASSWORD}
      JWT_SECRET: ${JWT_SECRET}
      CORS_ALLOWED_ORIGINS: ${CORS_ALLOWED_ORIGINS}
      # agrega aquí cualquier otra variable que lea tu backend
    networks:
      - app
      - db-net

  frontend:
    build: ./frontend
    image: <proyecto>-frontend:${APP_ENV}
    container_name: <proyecto>-${APP_ENV}-frontend
    restart: unless-stopped
    depends_on:
      - backend
    networks:
      - app
      - proxy-net

networks:
  app:
    driver: bridge
  proxy-net:
    external: true
  db-net:
    external: true
```

&nbsp;

### 3.5 `.env.example` (raíz). El `.env` real NO se sube.

```dotenv
# test o prod: nombra contenedores e imágenes
APP_ENV=test
DB_HOST=mysql-compartida
DB_PORT=3306
DB_NAME=<proyecto>_test
DB_USER=<proyecto>_test
DB_PASSWORD=cambia_esta_password
# mínimo 32 caracteres: openssl rand -base64 48
JWT_SECRET=cambia_este_secreto
CORS_ALLOWED_ORIGINS=https://<proyecto>-test.elias-mb.duckdns.org
```

&nbsp;

Y en `.gitignore`: `.env` (sin `.example`).

### 3.6 `Jenkinsfile` (raíz)

Solo cambia `<proyecto>` (aparece 4 veces) y, si usas Java 21, la imagen de Maven.

```groovy
pipeline {
    agent any
    environment {
        COMPOSE_PROJECT_NAME = "<proyecto>-${env.BRANCH_NAME}"
    }
    options {
        disableConcurrentBuilds()
        timestamps()
    }
    stages {
        stage('Validar rama') {
            steps {
                script {
                    if (!(env.BRANCH_NAME in ['test', 'prod'])) {
                        currentBuild.result = 'NOT_BUILT'
                        error("La rama '${env.BRANCH_NAME}' no se despliega (solo test y prod).")
                    }
                }
            }
        }
        stage('Tests backend') {
            steps {
                sh '''
                    docker run --rm \
                      -v "$WORKSPACE/backend":/app -w /app \
                      -v <proyecto>-m2:/root/.m2 \
                      maven:3.9-eclipse-temurin-17 mvn -B test
                '''
            }
            post {
                always {
                    junit allowEmptyResults: true, testResults: 'backend/target/surefire-reports/*.xml'
                }
            }
        }
        stage('Redes compartidas') {
            steps {
                sh '''
                    for red in proxy-net db-net; do
                      docker network inspect "$red" >/dev/null 2>&1 || docker network create "$red"
                    done
                '''
            }
        }
        stage('Parar servicios') {
            steps {
                withCredentials([file(credentialsId: "<proyecto>-env-${env.BRANCH_NAME}", variable: 'ENV_FILE')]) {
                    sh 'docker compose --env-file "$ENV_FILE" down || true'
                }
            }
        }
        stage('Construir imágenes') {
            steps {
                withCredentials([file(credentialsId: "<proyecto>-env-${env.BRANCH_NAME}", variable: 'ENV_FILE')]) {
                    sh 'docker compose --env-file "$ENV_FILE" build --no-cache'
                }
            }
        }
        stage('Levantar') {
            steps {
                withCredentials([file(credentialsId: "<proyecto>-env-${env.BRANCH_NAME}", variable: 'ENV_FILE')]) {
                    sh 'docker compose --env-file "$ENV_FILE" up -d --force-recreate'
                }
            }
        }
        stage('Limpiar') {
            steps {
                sh 'docker image prune -f'
            }
        }
    }
    post {
        success { echo "Desplegado en ${env.BRANCH_NAME}" }
        failure { echo "Falló el despliegue de ${env.BRANCH_NAME}" }
    }
}
```

&nbsp;

---

## 4\. Ajustes en el código (aquí se atora la mayoría)

### 4.1 Backend: todo por variables de entorno

En `application.properties`, con valores locales por defecto después de `:`:

```properties
spring.datasource.url=jdbc:mysql://${DB_HOST:localhost}:${DB_PORT:3306}/${DB_NAME:mi_base_local}?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=America/Mexico_City
spring.datasource.username=${DB_USER:root}
spring.datasource.password=${DB_PASSWORD:}

jwt.secret=${JWT_SECRET:clave-local-solo-para-desarrollo-de-32-caracteres-min}
cors.allowed-origins=${CORS_ALLOWED_ORIGINS:http://localhost:5173}

# Detrás del proxy HTTPS (sin esto Swagger y las redirecciones salen con http://)
server.forward-headers-strategy=framework
server.port=8080
```

&nbsp;

- Nada de IPs, contraseñas ni `localhost` fijos en el código.  
- Tu configuración de **CORS** debe leer `cors.allowed-origins` (o como lo llames) y no tener `http://localhost:5173` fijo.  
- Usa el nombre de propiedad que ya tengas para el JWT; solo hazlo leer `${JWT_SECRET}`.

### 4.2 Backend: los tests deben pasar **sin base de datos**

Jenkins corre `mvn test` en un contenedor limpio, sin MySQL. Si un test falla, **no se despliega**.

- El test que genera Spring Initializr (`contextLoads` con `@SpringBootTest`) **truena sin BD**. Opciones:  
  - **Recomendada:** agrega H2 solo para tests:

```xml
<dependency>
    <groupId>com.h2database</groupId>
    <artifactId>h2</artifactId>
    <scope>test</scope>
</dependency>
```

    y crea `backend/src/test/resources/application.properties`:

    ```properties

    spring.datasource.url=jdbc:h2:mem:testdb;MODE=MySQL;DB_CLOSE_DELAY=-1

    spring.datasource.username=sa

    spring.datasource.password=

    spring.jpa.hibernate.ddl-auto=create-drop

    jwt.secret=clave-de-tests-con-al-menos-treinta-y-dos-caracteres

    ```

  - O borra `contextLoads` y deja tests unitarios con Mockito.  
- Pruébalo antes en tu máquina **con tu MySQL apagado**: `cd backend && mvn test` debe salir `BUILD SUCCESS`.

### 4.3 Frontend: la API siempre en ruta relativa

- Axios o fetch con `baseURL: '/api'` (o `import.meta.env.VITE_API_URL || '/api'`). **Nunca** `http://localhost:8080` ni la IP del servidor.  
- Para desarrollo local, en `vite.config.js`:

```js
server: { proxy: { '/api': 'http://localhost:8080' } }
```

### 4.4 Base de datos

Elige una opción y avísame cuál:

- **A (recomendada):** `db/init.sql` con tus `CREATE TABLE` y datos semilla (usuario admin, catálogos). **Sin** `CREATE DATABASE` ni `USE`, porque lo cargo en `<proyecto>_test` y `<proyecto>_prod`. Usa `spring.jpa.hibernate.ddl-auto=none` o `validate`.  
- **B:** `spring.jpa.hibernate.ddl-auto=update` y Hibernate crea las tablas. Dime cómo se crea el primer usuario admin.

### 4.5 Si tu frontend es PWA (vite-plugin-pwa)

- El service worker **no debe responder las rutas del backend**, o el login y la API se rompen (te devuelve `index.html` en lugar de JSON). En `vite.config.js`:

```js
VitePWA({
  registerType: 'autoUpdate',
  manifest: {
    name: 'Mi App', short_name: 'MiApp',
    start_url: '/', scope: '/', display: 'standalone',
    theme_color: '#16a34a', background_color: '#ffffff',
    icons: [
      { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
  },
  workbox: {
    navigateFallbackDenylist: [/^\/api/, /^\/swagger-ui/, /^\/v3\/api-docs/],
  },
})
```

- `start_url` y `scope` deben ser `'/'`, porque la app va en la raíz del subdominio.  
- Los íconos deben existir en `public/`.  
- La PWA solo es instalable con **HTTPS**, y eso ya lo da el servidor. En local funciona con `npm run build && npm run preview`.  
- El `nginx.conf` de arriba ya evita cachear `sw.js` y `manifest.webmanifest`.

---

## 5\. Ramas (en este orden)

```sh
git checkout main && git pull
git checkout -b develop
# agrega todos los archivos y cambios de esta guía, con commits atómicos, p. ej.:
#   build(docker): agrega Dockerfile multi-stage del backend
#   build(docker): agrega Dockerfile y nginx.conf del frontend
#   build(docker): agrega docker-compose sin puertos publicados
#   ci: agrega pipeline de Jenkins para test y prod
#   fix(backend): configuracion por variables de entorno
#   test: tests sin base de datos (H2)
git push -u origin develop

# test y prod salen de main (la subida inicial); los cambios llegan solo por PR
git checkout main
git checkout -b test && git push -u origin test
git checkout main
git checkout -b prod && git push -u origin prod
git checkout develop
```

**No abras todavía el PR develop → test.** Lo hacemos juntos cuando Jenkins esté conectado, porque el merge es lo que dispara el primer despliegue.

---

## 6\. Antes de mandármelo: prueba local rápida

Con Docker Desktop, en la raíz del repo:

```sh
docker network create proxy-net
docker network create db-net
cp .env.example .env    # pon APP_ENV=test y tus datos
docker compose --env-file .env build
```

Si **construye las dos imágenes sin error**, vas bien. No hace falta que levante, porque la BD del servidor no existe en tu máquina. Y `cd backend && mvn test` → `BUILD SUCCESS`, con tu MySQL apagado.

---

## 7\. Lo que me tienes que mandar

1. **URL del repo** y nombre `<proyecto>` que elegiste.  
2. Si el repo es **privado**: agrégame como colaborador (`Elias-Manuel-Marquez-Bailon`).  
3. **Versión de Java** (17 o 21\) y si tu front es PWA.  
4. **Opción de BD** (A con `db/init.sql`, o B con `ddl-auto=update` y cómo se crea el admin).  
5. **Lista de variables de entorno** que lee tu backend, solo los nombres (ej. `MAIL_PASSWORD`). Los valores secretos me los pasas por privado, no por el grupo.  
6. Usuario y contraseña de prueba del admin, para verificar el despliegue.

### Lo que hago yo en el servidor (para que sepas qué sigue)

1. Creo `<proyecto>_test` y `<proyecto>_prod` con su usuario en la MySQL compartida y cargo tu `init.sql`.  
2. Agrego `<proyecto>.elias-mb.duckdns.org` y `<proyecto>-test...` al proxy Nginx y amplío el certificado HTTPS.  
3. En Jenkins: credenciales `<proyecto>-env-test` y `<proyecto>-env-prod` (tu `.env` de cada entorno) y job Multibranch `<proyecto>` (solo ramas test y prod).  
4. **Tú** creas el webhook en tu repo: Settings → Webhooks → Add webhook  
   - Payload URL: `http://3.232.178.135:8080/github-webhook/`  
   - Content type: `application/json` · Just the push event · Active  
5. PR develop → test → merge → Jenkins despliega test → revisamos `https://<proyecto>-test.elias-mb.duckdns.org` → PR test → prod → `https://<proyecto>.elias-mb.duckdns.org`.

---

## Checklist final

- [ ] `backend/Dockerfile` con `-Xmx256m` y la versión de Java correcta  
- [ ] `frontend/Dockerfile` \+ `frontend/nginx.conf` (bloque PWA si aplica)  
- [ ] `docker-compose.yml` **sin `ports`**, con `<proyecto>` en imágenes y contenedores, redes `proxy-net`/`db-net` externas  
- [ ] `Jenkinsfile` con `<proyecto>` (4 lugares)  
- [ ] `.env.example` subido, `.env` en `.gitignore`  
- [ ] `application.properties` todo con `${VARIABLES}` \+ `server.forward-headers-strategy=framework`  
- [ ] CORS leído de variable de entorno  
- [ ] `mvn test` pasa **sin MySQL**  
- [ ] Frontend llama a `/api` relativo  
- [ ] PWA: `navigateFallbackDenylist` con `/api`, `start_url: '/'`  
- [ ] `db/init.sql` sin `CREATE DATABASE`/`USE` (o avisar si usas `ddl-auto=update`)  
- [ ] Ramas `develop`, `test`, `prod` subidas; PR develop → test **sin abrir**  
- [ ] Datos de la sección 7 enviados