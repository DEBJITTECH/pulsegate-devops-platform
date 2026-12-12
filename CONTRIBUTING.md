# Contributing Guidelines

Thank you for contributing to **PulseGate**! Please follow these repository rules so all code, infrastructure, and Kubernetes manifests remain production-ready and secure.

## Repository Rules

1. **No Secrets or State in Git:**
   - Never commit `.env` files, AWS credentials, kubeconfigs, `*.tfstate`, or `terraform.tfvars` files.
   - Use **AWS Secrets Manager** + **External Secrets Operator** for runtime secrets and **GitHub OIDC** for CI/CD authentication.
2. **Branch & Pull Request Workflow:**
   - Do not push breaking changes directly to `main`; create a feature branch (`feat/...`, `fix/...`, `infra/...`) and open a Pull Request.
   - Use Conventional Commit messages (e.g., `feat:`, `fix:`, `docs:`, `infra:`, `chore:`).
3. **Code & Infrastructure Quality Gates:**
   - All backend changes must include/pass `pytest -v` in `app/backend`.
   - All frontend changes must pass `npm run build` in `app/frontend`.
   - All Terraform changes must pass `terraform fmt -check -recursive`, `terraform validate`, and **Checkov** security scans without suppressed critical findings.
   - All Helm chart changes must pass `helm lint deploy/helm/pulsegate`.
4. **Least-Privilege Security:**
   - Containers must run as non-root users (`USER` set explicitly in Dockerfiles and `runAsNonRoot: true` in Kubernetes manifests).
   - Security Groups and IAM policies must avoid `0.0.0.0/0` database ingress and wildcard `*` resource scopes wherever an ARN or Security Group ID can be referenced.

## Local Verification Before Opening a PR

```bash
# Run full local stack
docker compose up --build

# Run backend tests
cd app/backend
pytest -v
```
