# PulseGate — Cloud-Native API Rate Limiter & Webhook Delivery Platform

PulseGate is a production-styled 3-tier DevSecOps & GitOps platform on AWS EKS. It synthesizes **modular Infrastructure as Code, keyless OIDC, and production Kubernetes primitives** with **shift-left DevSecOps scanning, Redis caching/rate-limiting, ArgoCD GitOps, and Prometheus/Grafana observability**.

---

## Architecture

```mermaid
flowchart LR
    Dev["Developer Push / PR"] --> GH["GitHub Actions (OIDC)"]
    subgraph CI["DevSecOps CI Pipeline"]
        Test["pytest + Vite Build + Helm Lint"] --> Scan["Trivy FS + Image Scan + Checkov IaC"]
        Scan --> ECR["AWS ECR (Immutable Tags)"]
        ECR --> GitOpsBump["Update Helm values.yaml"]
    end
    GH --> CI
    GitOpsBump --> ArgoCD["ArgoCD (Auto-Sync & Self-Heal)"]
    subgraph EKS["AWS EKS Cluster (Private Subnets)"]
        ALB["AWS ALB Ingress + TLS"] --> FE["React Frontend (Nginx Non-Root)"]
        FE --> BE["FastAPI Gateway + HPA + PDB"]
        PreSync["K8s PreSync DB Migration Job"] -.-> RDS
        BE --> Redis["Redis (Rate Limiter + NetworkPolicy)"]
        BE --> RDS["Private KMS-Encrypted RDS PostgreSQL"]
        ESO["External Secrets Operator"] --> SM["AWS Secrets Manager"]
        Prom["Prometheus + Alertmanager + Grafana"] --> BE
    end
    ArgoCD --> EKS
```

---

## Engineering & Security Highlights

| Area | Design Choice | Why It Matters |
|---|---|---|
| **IaC & Network Isolation** | Modular Terraform (`network`, `eks`, `rds`, `ecr`, `oidc`) | EKS nodes run in private subnets; RDS runs in isolated DB subnets with KMS encryption and Security Group ingress restricted strictly to EKS nodes/control plane. |
| **Keyless CI/CD** | GitHub Actions OIDC (`modules/oidc`) | Zero static AWS IAM keys stored in GitHub Secrets; IAM permissions are scoped to the specific ECR repositories and EKS cluster ARN. |
| **Shift-Left DevSecOps** | Checkov + Trivy FS & Container Scan + non-root containers | Blocks vulnerable dependencies, IaC misconfigurations, and high/critical image CVEs before images ever reach ECR. |
| **GitOps Delivery** | Helm Chart + ArgoCD `PreSync` Hook | Schema migrations (`migration-job.yaml`) run before new backend pods roll out; `PodDisruptionBudget` and `HPA` protect availability under load. |
| **Observability & Load Testing** | Custom `/metrics` + `ServiceMonitor` + `PrometheusRule` + `k6` | Tracks `pulsegate_rate_limit_decisions_total` and `pulsegate_http_request_duration_seconds`; includes `loadtest/k6-rate-limit-test.js` to demonstrate live throttling and HPA scaling. |
| **FinOps Control** | `destroy-infra.yml` + ECR lifecycle policy | Keeps only the last 15 container images and provides a guarded `DESTROY` workflow to tear down AWS resources cleanly. |

---

## Quick Start (Local Stack via Docker Compose)

Run the entire 3-tier application + PostgreSQL + Redis + Prometheus locally:

```bash
docker compose up --build
```

- **Frontend UI:** `http://localhost:8080`
- **Backend API & Docs:** `http://localhost:8000/docs`
- **Backend Prometheus Metrics:** `http://localhost:8000/metrics`
- **Prometheus UI:** `http://localhost:9090`

Run the backend unit/API tests standalone:

```bash
cd app/backend
pip install -r requirements.txt
pytest -v
```

Run the load test (with [k6](https://k6.io/) installed) to trigger HTTP `429` throttling and observe metrics:

```bash
k6 run loadtest/k6-rate-limit-test.js
```

---

## AWS EKS + ArgoCD Deployment Guide

1. **Provision AWS Infrastructure:**
   ```bash
   cd infra/terraform
   cp terraform.tfvars.example terraform.tfvars
   # Edit github_repository in terraform.tfvars
   terraform init
   terraform plan
   terraform apply
   ```
2. **Configure GitHub Repository Variables:**
   - Set `AWS_OIDC_ROLE_ARN` in GitHub Repository Variables to the `github_oidc_role_arn` Terraform output.
3. **Install Cluster Add-ons on EKS:**
   - AWS Load Balancer Controller, External Secrets Operator (configured with a `ClusterSecretStore` named `aws-secrets-manager`), `kube-prometheus-stack` (`deploy/monitoring/prometheus-values.yaml`), and ArgoCD.
4. **Apply Monitoring & ArgoCD GitOps Resources:**
   ```bash
   kubectl apply -f deploy/monitoring/servicemonitor.yaml
   kubectl apply -f deploy/monitoring/alert-rules.yaml
   kubectl apply -f deploy/argocd/appproject.yaml
   kubectl apply -f deploy/argocd/application.yaml
   ```

---

## Repository Layout

```text
├── .github/workflows/      # DevSecOps CI, Terraform Checkov validation, FinOps destroy
├── app/
│   ├── backend/            # FastAPI, SQLAlchemy, Redis rate limiter, Prometheus /metrics, pytest
│   └── frontend/           # React + Vite dashboard served via unprivileged Nginx
├── deploy/
│   ├── argocd/             # ArgoCD AppProject & Application
│   ├── helm/pulsegate/     # Helm chart (HPA, PDB, NetworkPolicy, ExternalSecret, PreSync Job, ALB Ingress)
│   └── monitoring/         # Prometheus values, ServiceMonitor, Alertmanager rules
├── infra/terraform/        # Modular AWS VPC, EKS, private RDS, ECR, and GitHub OIDC
└── loadtest/               # k6 burst load test script
```
