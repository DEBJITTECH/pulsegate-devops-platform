output "vpc_id" {
  description = "VPC ID"
  value       = module.network.vpc_id
}

output "eks_cluster_name" {
  description = "EKS cluster name"
  value       = module.eks.cluster_name
}

output "eks_cluster_endpoint" {
  description = "EKS API server endpoint"
  value       = module.eks.cluster_endpoint
}

output "rds_endpoint" {
  description = "Private RDS PostgreSQL endpoint"
  value       = module.rds.db_endpoint
}

output "rds_secret_arn" {
  description = "AWS Secrets Manager ARN containing RDS connection string"
  value       = module.rds.db_secret_arn
}

output "ecr_repository_urls" {
  description = "ECR repository URLs keyed by repository name"
  value       = module.ecr.repository_urls
}

output "github_oidc_role_arn" {
  description = "IAM Role ARN assumed by GitHub Actions via OIDC"
  value       = module.oidc.role_arn
}
