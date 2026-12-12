<p align="center">
  <img src="./assets/banner.svg" alt="PulseGate DevSecOps & GitOps Platform Banner" width="100%" />
</p>

<h1 align="center">🚀 PulseGate: Production-Grade DevSecOps + GitOps Platform on AWS EKS</h1>

<p align="center">
  <img src="https://img.shields.io/badge/AWS-EKS%20%7C%20RDS%20%7C%20ECR%20%7C%20VPC-232F3E?style=for-the-badge&logo=amazonwebservices&logoColor=white" />
  <img src="https://img.shields.io/badge/Terraform-Modular%20IaC-7B42BC?style=for-the-badge&logo=terraform&logoColor=white" />
  <img src="https://img.shields.io/badge/GitHub%20Actions-OIDC%20DevSecOps-2088FF?style=for-the-badge&logo=githubactions&logoColor=white" />
  <img src="https://img.shields.io/badge/ArgoCD-GitOps%20CD-EF7B4D?style=for-the-badge&logo=argo&logoColor=white" />
  <img src="https://img.shields.io/badge/Trivy%20%2B%20Checkov-Security%20Gates-1904DA?style=for-the-badge&logo=aquasecurity&logoColor=white" />
  <img src="https://img.shields.io/badge/Prometheus%20%2B%20Grafana-Observability-E6522C?style=for-the-badge&logo=prometheus&logoColor=white" />
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-10b981?style=for-the-badge" alt="MIT License" /></a>
  <a href="./CONTRIBUTING.md"><img src="https://img.shields.io/badge/Contributions-Welcome-ff69b4?style=for-the-badge&logo=gitbook&logoColor=white" alt="Contributing" /></a>
  <a href="./CODE_OF_CONDUCT.md"><img src="https://img.shields.io/badge/Code%20of%20Conduct-Enforced-blueviolet?style=for-the-badge" alt="Code of Conduct" /></a>
  <a href="./SECURITY.md"><img src="https://img.shields.io/badge/Security-Policy-0ea5e9?style=for-the-badge&logo=shield&logoColor=white" alt="Security Policy" /></a>
</p>

> [!IMPORTANT]
> **PulseGate** is a cloud-native **3-tier API Rate Limiter & Webhook Delivery Gateway** (React + FastAPI + Redis + PostgreSQL) designed to showcase real-world **Platform Engineering, DevSecOps, and GitOps** practices end to end—combining **modular AWS Terraform + OIDC + RDS** with **shift-left security scanning, ArgoCD auto-sync, and Prometheus/Grafana observability**.

---

## 💡 How This Project Works (Simple Plain-English Guide)

If you want to explain this entire project in an interview—or understand it quickly without DevOps jargon—think of **PulseGate** as a **Smart Bouncer + Delivery Desk** for apps:

- When apps send webhook notifications (like *"invoice paid"* or *"order created"*), too many requests at once can crash the receiving server.
- **PulseGate** sits in front: it checks how many events a tenant has sent in the last minute. If they are within their limit, it delivers the event (`202 Accepted`); if they send too many, it politely blocks the extra traffic (`429 Too Many Requests`).

### 🧩 Every Part of the Project in Plain English

| Layer | Real Tool | Simple Role ("What It Actually Does") |
|---|---|---|
| **Control Desk (UI)** | React + Nginx (`app/frontend`) | The web dashboard at `http://localhost:8080` where you set limits, trigger test bursts, and watch live charts. |
| **Traffic Controller (API)** | FastAPI (`app/backend`) | Receives incoming webhook events, asks Redis if the tenant still has quota, and saves logs to PostgreSQL. |
| **Fast Stopwatch** | Redis (`redis:7-alpine`) | Counts requests per tenant in memory in milliseconds and resets the counter every 60 seconds. |
| **Permanent Ledger** | PostgreSQL / AWS RDS | Stores registered webhook URLs and an audit history of every delivered (`202`) or blocked (`429`) event. |
| **Cloud Blueprint Robot** | Terraform (`infra/terraform`) | Automatically builds the entire AWS environment (VPC network, EKS Kubernetes cluster, private database, ECR, and OIDC security) from code. |
| **Security Inspectors** | Trivy + Checkov (`.github/workflows`) | Automatically scan code, Docker images, and Terraform files for vulnerabilities before anything is allowed to deploy. |
| **Auto-Sync Butler** | ArgoCD + Helm (`deploy/`) | Watches this GitHub repo; whenever a new Docker image tag is committed, ArgoCD runs DB migrations first and rolls out the update with zero downtime. |
| **Heartbeat Monitor** | Prometheus + Grafana + k6 | Watches request speed, error rates, and throttling live—and triggers Kubernetes HPA to add more backend pods automatically under heavy traffic. |

### 🖱️ What Happens When You Click **"⚡ Simulate 6x Burst"** in the UI?

```text
1. React UI sends 6 webhook events to /api/v1/events
2. Nginx forwards /api/* safely to the FastAPI backend
3. FastAPI asks Redis: "Has this tenant exceeded their per-minute limit?"
   ├─► First N requests: Allowed (HTTP 202) ─► Logged in PostgreSQL ─► Green bar on timeline
   └─► Extra requests:  Blocked (HTTP 429) ─► Logged in PostgreSQL ─► Red bar on timeline
4. Prometheus scrapes /metrics every 10–15s so traffic spikes show up immediately
```

---

<h2 id="ui-preview">🖥️ Real-Time Project UI Experience</h2>

Get an instant visual feel for the live **PulseGate Control Plane** (`http://localhost:8080`)—no setup required to preview how the telemetry, rate limiter, and audit trail work together:

### 1️⃣ Live Telemetry Dashboard, KPIs & Traffic Breakdown
> Real-time KPI cards, `3s` auto-refreshing telemetry, SVG event timeline (`202` delivered vs. `429` throttled), and the Traffic Decision Breakdown ring chart.

<p align="center">
  <img src="./assets/ui-dashboard-overview.png" alt="PulseGate Control Plane Overview Dashboard" width="95%" />
</p>

### 2️⃣ Interactive Live Request Path & Bar Hover Inspection
> Triggering a burst animates the exact request path (`React UI → FastAPI → Redis Limiter → PostgreSQL`), flags `429` throttling right at the Redis gate, and lets you hover any timeline bar to inspect its tenant and retry window.

<p align="center">
  <img src="./assets/ui-live-throttling.png" alt="Interactive Live Request Path and Bar Hover Inspection" width="95%" />
</p>

### 3️⃣ Webhook Configuration, 6x Burst Simulator & Audit Log
> Register per-tenant limits, click **⚡ Simulate 6x Burst** to stress-test Redis rate limiting in one click, and inspect every decision persisted in PostgreSQL.

<p align="center">
  <img src="./assets/ui-controls-and-logs.png" alt="Webhook Controls, Burst Tester, and PostgreSQL Audit Log" width="95%" />
</p>

---

## 🛠️ Tech Stack Used

### 🚀 Core Application & Container Stack

<p align="center">
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg" height="45" alt="React"/>
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/fastapi/fastapi-original.svg" height="45" alt="FastAPI"/>
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/redis/redis-original.svg" height="45" alt="Redis"/>
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/postgresql/postgresql-original.svg" height="45" alt="PostgreSQL"/>
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/docker/docker-original.svg" height="45" alt="Docker"/>
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nginx/nginx-original.svg" height="45" alt="Nginx"/>
</p>

<p align="center">
  React (Vite) • FastAPI (Python 3.12) • Redis • PostgreSQL 16 • Docker Multi-Stage • Unprivileged Nginx
</p>

---

### 🔐 DevSecOps, IaC & Security Gates

<p align="center">
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/terraform/terraform-original.svg" height="45" alt="Terraform"/>
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/githubactions/githubactions-original.svg" height="45" alt="GitHub Actions"/>
  <img src="https://raw.githubusercontent.com/aquasecurity/trivy/main/docs/imgs/logo.png" height="45" alt="Trivy"/>
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/sonarqube/sonarqube-original.svg" height="45" alt="SonarQube"/>
</p>

<p align="center">
  Modular Terraform • GitHub OIDC (Keyless AWS Auth) • Trivy FS &amp; Image Scan • Checkov IaC Scan • SonarQube Config
</p>

---

### ☸️ Cloud, GitOps & Observability

<p align="center">
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/amazonwebservices/amazonwebservices-original-wordmark.svg" height="45" alt="AWS"/>
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/kubernetes/kubernetes-plain.svg" height="45" alt="Kubernetes"/>
  <img src="https://helm.sh/img/helm.svg" height="45" alt="Helm"/>
  <img src="https://argo-cd.readthedocs.io/en/stable/assets/logo.png" height="45" alt="ArgoCD"/>
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/prometheus/prometheus-original.svg" height="45" alt="Prometheus"/>
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/grafana/grafana-original.svg" height="45" alt="Grafana"/>
</p>

<p align="center">
  AWS EKS 1.31 • Amazon RDS (KMS) • Amazon ECR • Helm v3 • ArgoCD • Prometheus &amp; Grafana • k6 Load Testing
</p>

---

## 🏗️ Cloud & Kubernetes Architecture

![PulseGate AWS Cloud and Kubernetes Architecture](./assets/architecture.svg)

<details>
<summary><b>🔍 Interactive Walkthrough: How Traffic, Secrets, and Scaling Flow in Production</b></summary>

1. **Ingress & TLS:** External requests hit the **AWS Application Load Balancer** (`deploy/helm/pulsegate/templates/ingress.yaml`), which routes `/api/*` to `pulsegate-backend:8000` and `/` to the unprivileged Nginx React container (`pulsegate-frontend:8080`).
2. **Rate Limiting & Persistence:** `FastAPI` checks per-tenant quotas in **Redis** (`deploy/helm/pulsegate/templates/redis.yaml`, protected by `NetworkPolicy` so only `pulsegate-backend` pods can reach port `6379`) and writes delivery audit logs to **private KMS-encrypted RDS PostgreSQL** (`infra/terraform/modules/rds`).
3. **Zero Static Secrets:** RDS credentials are generated with `random_password` in Terraform, stored in **AWS Secrets Manager**, and synced at runtime via **External Secrets Operator** (`deploy/helm/pulsegate/templates/external-secret.yaml`).
4. **Autoscaling & Availability:** Under load spikes, **HorizontalPodAutoscaler** (`hpa.yaml`) scales backend replicas from `2` up to `10` while **PodDisruptionBudget** (`pdb.yaml`) guarantees at least 1 healthy replica during node drains or rolling updates.

</details>

---

## 🔄 End-to-End DevSecOps CI & GitOps CD Flow

![End-to-End DevSecOps CI and GitOps CD Pipeline](./assets/cicd-flow.svg)

| Pipeline Stage | Tooling | What Happens |
|---|---|---|
| **CI — Test & Lint** | `pytest`, `vite build`, `helm lint` | Verifies API endpoints, rate-limit `429` enforcement, UI bundle, and Helm templates. |
| **CI — Security Gate** | `Trivy` (FS + Image), `Checkov` | Fails the pipeline on `HIGH`/`CRITICAL` CVEs or insecure Terraform configurations. |
| **CI — Keyless Push** | `GitHub OIDC` + `Amazon ECR` | Assumes a scoped IAM role (`modules/oidc`) and pushes immutable SHA-tagged images. |
| **CD — GitOps Bump** | `yq` + `ArgoCD` | Updates `deploy/helm/pulsegate/values.yaml` with the new SHA tag; ArgoCD auto-syncs EKS. |
| **CD — Safe Rollout** | `ArgoCD PreSync Job` | Executes `migrations/init.sql` before new backend pods start serving traffic. |

---

## 🛡️ Security & Engineering Upgrades (Why This Stands Out)

![Hardening Upgrades Over Standard Tutorial Setups](./assets/security-hardening.svg)

<details>
<summary><b>📋 Click to expand: Architectural Trade-offs & Interview Talking Points</b></summary>

| Component | Decision Made | Alternative Rejected | Engineering Reason |
|---|---|---|---|
| **RDS Ingress** | Restricted strictly to EKS Node & Cluster SGs (`modules/rds/main.tf`) | `0.0.0.0/0` inside VPC | Prevents lateral access from unintended VPC workloads. |
| **CI/CD Auth** | GitHub OIDC scoped to ECR ARNs & EKS ARN (`modules/oidc/main.tf`) | Long-lived IAM access keys or `Resource = "*"` | Eliminates static secret rotation risk and enforces least privilege. |
| **DB Migrations** | ArgoCD `PreSync` Hook Job (`templates/migration-job.yaml`) | Running DDL inside app startup on every replica | Avoids race conditions across horizontally scaled pods. |
| **FinOps Control** | ECR 15-image retention + `destroy-infra.yml` guard | Manual console cleanup | Prevents orphaned NAT Gateways, Load Balancers, and storage drift. |

</details>

---

## 🧭 Quick Navigation Guide

> [!NOTE]
> Use the table below to jump directly to any implementation step—whether you want to run everything locally in 2 minutes or deploy the full AWS EKS + ArgoCD stack.

| Phase | Step | Jump To |
|---|---|---|
| **UI Preview** | Visual walkthrough of the live PulseGate Control Plane | <a href="#ui-preview">Real-Time UI Experience</a> |
| **Local Setup** | Run 3-tier stack + Prometheus locally with Docker Compose | <a href="#step-1">Step 1: Local Quickstart</a> |
| **Testing & Load** | Run `pytest` unit tests and `k6` rate-limit burst simulation | <a href="#step-2">Step 2: Tests & Load Testing</a> |
| **AWS Provisioning** | Provision VPC, EKS, private RDS, ECR & OIDC with Terraform | <a href="#step-3">Step 3: Terraform Infrastructure</a> |
| **CI/CD Setup** | Configure GitHub OIDC variables for automated DevSecOps pipelines | <a href="#step-4">Step 4: GitHub Actions DevSecOps</a> |
| **EKS Add-ons** | Install ALB Controller, External Secrets & Prometheus Stack | <a href="#step-5">Step 5: Cluster Add-ons & Monitoring</a> |
| **GitOps Delivery** | Deploy PulseGate via ArgoCD + PreSync DB migrations | <a href="#step-6">Step 6: ArgoCD GitOps Sync</a> |
| **FinOps Cleanup** | Tear down all AWS resources cleanly to avoid cloud charges | <a href="#step-7">Step 7: Clean Up & FinOps Teardown</a> |

---

## 💻 Prerequisites

- **For Local Mode:** Docker & Docker Compose v2 (optional: Python 3.12+, Node.js 20+, and `k6` for load testing)
- **For AWS EKS Mode:** AWS CLI v2, Terraform `>= 1.6.0`, `kubectl`, `helm v3`

---

<h2 id="step-1">🧱 Step 1: Run the Full Stack Locally (Docker Compose)</h2>

Launch **PostgreSQL 16**, **Redis 7**, **FastAPI Backend**, **React + Nginx Frontend**, and **Prometheus** with one command:

```bash
docker compose up --build
```

Once healthy, open the local services:

| Service | Local URL | Purpose |
|---|---|---|
| **PulseGate Dashboard** | `http://localhost:8080` | Register tenant webhooks, send test events, view audit logs |
| **FastAPI Swagger UI** | `http://localhost:8000/docs` | Interactive OpenAPI docs & endpoint testing |
| **Prometheus Metrics** | `http://localhost:8000/metrics` | Raw `pulsegate_*` counters & latency histograms |
| **Prometheus UI** | `http://localhost:9090` | Query `pulsegate_rate_limit_decisions_total` in real time |

<details>
<summary><b>✅ Verify local endpoints via curl</b></summary>

```bash
# 1. Health & readiness check
curl http://localhost:8000/healthz
curl http://localhost:8000/readyz

# 2. Register a tenant webhook with a 2 req/min limit
curl -X POST http://localhost:8000/api/v1/webhooks \
  -H "Content-Type: application/json" \
  -d '{"tenant_id":"acme-pay","target_url":"https://hooks.example.com/ingest","rate_limit_per_min":2}'

# 3. Send 3 events (3rd returns HTTP 429 Too Many Requests)
for i in 1 2 3; do
  curl -i -X POST http://localhost:8000/api/v1/events \
    -H "Content-Type: application/json" \
    -d '{"tenant_id":"acme-pay","event_type":"invoice.paid","payload":{"attempt":'$i'}}'
done
```

</details>

---

<h2 id="step-2">🧪 Step 2: Run Unit Tests & Load Testing (k6)</h2>

### 1️⃣ Backend Unit & Rate-Limit Tests

```bash
cd app/backend
pip install -r requirements.txt
pytest -v
```

### 2️⃣ Simulate Traffic Burst & Throttling with k6

With the stack running (`docker compose up`), trigger a burst of concurrent webhook events using [`loadtest/k6-rate-limit-test.js`](./loadtest/k6-rate-limit-test.js):

```bash
k6 run loadtest/k6-rate-limit-test.js
```

> [!TIP]
> Watch `sum by (decision) (rate(pulsegate_rate_limit_decisions_total[1m]))` in Prometheus (`http://localhost:9090`) during the `k6` run to see `allowed` vs `throttled` traffic in real time!

---

<h2 id="step-3">☁️ Step 3: Provision AWS Infrastructure with Modular Terraform</h2>

> [!IMPORTANT]
> Update `github_repository` in `terraform.tfvars` to match your `<github-username>/<repo-name>` before running `terraform apply`, so AWS IAM OIDC trusts only your repository.

```bash
cd infra/terraform
cp terraform.tfvars.example terraform.tfvars
# Edit github_repository if forked (defaults to DEBJITTECH/pulsegate-devops-platform)

terraform init
terraform fmt -check -recursive
terraform validate
terraform plan -out=tfplan
terraform apply tfplan
```

Capture the outputs for the next steps:

```bash
terraform output
aws eks update-kubeconfig --region us-east-1 --name $(terraform output -raw eks_cluster_name)
```

<details>
<summary><b>📂 What Terraform creates (5 modular layers)</b></summary>

- `modules/network`: Multi-AZ VPC (`10.20.0.0/16`) with public, private EKS, and isolated DB subnets.
- `modules/eks`: EKS `1.31` cluster with `eks-pod-identity-agent`, `vpc-cni`, `coredns`, and managed nodes in private subnets.
- `modules/rds`: Private KMS-encrypted PostgreSQL 16 + Secrets Manager DSN (`pulsegate-prod/rds/database-url`) with Security Group ingress locked to EKS.
- `modules/ecr`: Immutable `pulsegate-backend` and `pulsegate-frontend` repositories with scan-on-push and 15-image lifecycle retention.
- `modules/oidc`: GitHub Actions OIDC identity provider and least-privilege IAM role.

</details>

---

<h2 id="step-4">🔐 Step 4: Configure GitHub Actions DevSecOps Pipelines</h2>

1. In your GitHub repository, go to **Settings → Secrets and variables → Actions → Variables**.
2. Add a repository variable:
   - **Name:** `AWS_OIDC_ROLE_ARN`
   - **Value:** Output of `terraform output -raw github_oidc_role_arn`
3. Workflows included in [`.github/workflows/`](./.github/workflows):
   - [`ci-devsecops.yml`](./.github/workflows/ci-devsecops.yml): Runs `pytest`, Vite build, `helm lint`, Trivy FS & image scans, pushes SHA-tagged images to ECR, and updates `deploy/helm/pulsegate/values.yaml`.
   - [`terraform-iac.yml`](./.github/workflows/terraform-iac.yml): Runs `terraform fmt`, `terraform validate`, and **Checkov** IaC security scanning on PRs.
   - [`destroy-infra.yml`](./.github/workflows/destroy-infra.yml): Guarded FinOps teardown workflow.

---

<h2 id="step-5">📊 Step 5: Install EKS Add-ons & Observability Stack</h2>

Install **AWS Load Balancer Controller**, **External Secrets Operator**, **kube-prometheus-stack**, and **ArgoCD**:

```bash
# 1. Add Helm repositories
helm repo add eks https://aws.github.io/eks-charts
helm repo add external-secrets https://charts.external-secrets.io
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo add argo https://argoproj.github.io/argo-helm
helm repo update

# 2. Install External Secrets Operator
helm upgrade --install external-secrets external-secrets/external-secrets \
  -n external-secrets --create-namespace

# 3. Install Prometheus + Grafana monitoring stack
helm upgrade --install kube-prometheus-stack prometheus-community/kube-prometheus-stack \
  -n monitoring --create-namespace \
  -f deploy/monitoring/prometheus-values.yaml

kubectl apply -f deploy/monitoring/servicemonitor.yaml
kubectl apply -f deploy/monitoring/alert-rules.yaml

# 4. Install ArgoCD
helm upgrade --install argocd argo/argo-cd -n argocd --create-namespace
```

> [!NOTE]
> Configure a `ClusterSecretStore` named `aws-secrets-manager` (using Pod Identity or IRSA) so [`external-secret.yaml`](./deploy/helm/pulsegate/templates/external-secret.yaml) can sync `pulsegate-prod/rds/database-url` into the `pulsegate` namespace.

---

<h2 id="step-6">🚀 Step 6: Deploy via ArgoCD GitOps</h2>

Update `repoURL` in [`deploy/argocd/appproject.yaml`](./deploy/argocd/appproject.yaml) and [`deploy/argocd/application.yaml`](./deploy/argocd/application.yaml) to your GitHub repository URL, then apply:

```bash
kubectl apply -f deploy/argocd/appproject.yaml
kubectl apply -f deploy/argocd/application.yaml
```

Verify the `PreSync` database migration job, pods, HPA, and ingress:

```bash
kubectl get jobs,pods,hpa,pdb,ingress -n pulsegate
```

---

<h2 id="step-7">🧹 Step 7: Clean Up & FinOps Teardown</h2>

To avoid ongoing AWS charges (EKS control plane, NAT Gateway, RDS, ALB):

```bash
# 1. Delete ArgoCD app so Kubernetes removes the AWS ALB first
kubectl delete -f deploy/argocd/application.yaml

# 2. Destroy all Terraform-managed infrastructure
cd infra/terraform
terraform destroy -auto-approve
```

*(Alternatively, run the guarded `FinOps Infrastructure Teardown` GitHub Actions workflow by typing `DESTROY`.)*

---

## 📂 Repository Structure

```text
├── .github/workflows/          # DevSecOps CI, Checkov Terraform scan, FinOps teardown
├── app/
│   ├── backend/                # FastAPI, SQLAlchemy, Redis rate limiter, /metrics, pytest
│   └── frontend/               # React + Vite dashboard served via unprivileged Nginx
├── assets/                     # Custom SVG diagrams + live UI preview screenshots (ui-*.png)
├── deploy/
│   ├── argocd/                 # ArgoCD AppProject & Application
│   ├── helm/pulsegate/         # Helm chart (HPA, PDB, NetworkPolicy, ExternalSecret, PreSync Job, ALB Ingress)
│   └── monitoring/             # Prometheus Helm values, ServiceMonitor, Alertmanager rules
├── infra/terraform/            # Modular AWS VPC, EKS, private KMS RDS, ECR, and GitHub OIDC
├── loadtest/                   # k6 burst load test script
├── docker-compose.yml          # One-command local full-stack environment
├── CODE_OF_CONDUCT.md          # Community behavior standards
├── CONTRIBUTING.md             # Branch, security, and CI contribution rules
├── LICENSE                     # MIT License
├── SECURITY.md                 # Vulnerability reporting and CI security policy
└── sonar-project.properties    # SonarQube analysis configuration
```

---

## 📜 Governance, Rules & License

- **License:** Distributed under the [MIT License](./LICENSE).
- **Contributing Rules:** See [CONTRIBUTING.md](./CONTRIBUTING.md) for branch conventions, least-privilege IaC/container rules, and required CI checks.
- **Code of Conduct:** Participation is governed by [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).
- **Security Policy:** See [SECURITY.md](./SECURITY.md) for vulnerability disclosure guidelines.
