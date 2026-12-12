variable "aws_region" {
  description = "AWS region for all PulseGate infrastructure"
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Project prefix for naming AWS resources"
  type        = string
  default     = "pulsegate"
}

variable "environment" {
  description = "Deployment environment (dev, staging, prod)"
  type        = string
  default     = "prod"
}

variable "vpc_cidr" {
  description = "CIDR block for the PulseGate VPC"
  type        = string
  default     = "10.20.0.0/16"
}

variable "single_nat_gateway" {
  description = "Use a single NAT Gateway to minimize portfolio/dev NAT costs"
  type        = bool
  default     = true
}

variable "eks_cluster_version" {
  description = "Kubernetes version for AWS EKS"
  type        = string
  default     = "1.31"
}

variable "eks_node_instance_types" {
  description = "EC2 instance types for EKS managed node group"
  type        = list(string)
  default     = ["t3.medium"]
}

variable "github_repository" {
  description = "GitHub repository allowed to assume the OIDC deploy role (owner/repo)"
  type        = string
  default     = "your-github-username/pulsegate-devops-platform"
}
