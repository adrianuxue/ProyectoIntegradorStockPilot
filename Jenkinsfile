// StockPilot CI/CD — per the shared-EC2 deployment guide (guia-despliegue-companeros.md).
//
// Flow: main -> develop -> PR -> test (deploys TEST) -> PR -> prod (deploys PROD).
// Only test and prod branches deploy; credentials come from Jenkins FILE
// credentials "stockpilot-env-test" / "stockpilot-env-prod" (.env per env).

pipeline {
    agent any
    environment {
        COMPOSE_PROJECT_NAME = "stockpilot-${env.BRANCH_NAME}"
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
                      -v "$WORKSPACE/stockpilot-backend":/app -w /app \
                      -v stockpilot-m2:/root/.m2 \
                      maven:3.9-eclipse-temurin-17 mvn -B test
                '''
            }
            post {
                always {
                    junit allowEmptyResults: true, testResults: 'stockpilot-backend/target/surefire-reports/*.xml'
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
                withCredentials([file(credentialsId: "stockpilot-env-${env.BRANCH_NAME}", variable: 'ENV_FILE')]) {
                    sh 'docker compose --env-file "$ENV_FILE" down || true'
                }
            }
        }
        stage('Construir imagenes') {
            steps {
                withCredentials([file(credentialsId: "stockpilot-env-${env.BRANCH_NAME}", variable: 'ENV_FILE')]) {
                    sh 'docker compose --env-file "$ENV_FILE" build --no-cache'
                }
            }
        }
        stage('Levantar') {
            steps {
                withCredentials([file(credentialsId: "stockpilot-env-${env.BRANCH_NAME}", variable: 'ENV_FILE')]) {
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
        failure { echo "Fallo el despliegue de ${env.BRANCH_NAME}" }
    }
}
