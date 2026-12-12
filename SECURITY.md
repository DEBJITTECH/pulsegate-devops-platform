# Security Policy

## Supported Versions

Only the latest `main` branch of **PulseGate** is actively maintained with security updates.

## Reporting a Vulnerability

If you discover a security vulnerability in the application code, Terraform modules, Helm chart, or GitHub Actions workflows:

1. **Do not** open a public GitHub issue with exploit details.
2. Report it privately using GitHub **Security Advisories** (`Security` tab → `Report a vulnerability`) or contact the maintainer directly via GitHub (`@DEBJITTECH`).
3. Include a clear description of the issue, affected files/resources, and steps to reproduce.

## Security Standards Enforced in CI

- **Trivy** filesystem & container image vulnerability scanning (`CRITICAL` and `HIGH` severity gates).
- **Checkov** Terraform Infrastructure-as-Code compliance checks.
- **Keyless OIDC** federation for AWS ECR and Terraform CI runs.
- **Non-root containers** and Kubernetes `NetworkPolicy` isolation.
