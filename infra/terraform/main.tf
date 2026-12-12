module "network" {
  source = "./modules/network"

  name_prefix        = "${var.project_name}-${var.environment}"
  vpc_cidr           = var.vpc_cidr
  single_nat_gateway = var.single_nat_gateway
}

module "eks" {
  source = "./modules/eks"

  cluster_name        = "${var.project_name}-${var.environment}-eks"
  cluster_version     = var.eks_cluster_version
  vpc_id              = module.network.vpc_id
  private_subnet_ids  = module.network.private_subnets
  node_instance_types = var.eks_node_instance_types
}

module "rds" {
  source = "./modules/rds"

  name_prefix                  = "${var.project_name}-${var.environment}"
  vpc_id                       = module.network.vpc_id
  database_subnet_group_name   = module.network.database_subnet_group_name
  eks_node_security_group_id   = module.eks.node_security_group_id
  eks_cluster_security_group_id = module.eks.cluster_security_group_id
}

module "ecr" {
  source = "./modules/ecr"

  name_prefix = var.project_name
  repositories = [
    "${var.project_name}-backend",
    "${var.project_name}-frontend",
  ]
}

module "oidc" {
  source = "./modules/oidc"

  role_name           = "${var.project_name}-${var.environment}-github-actions"
  github_repository   = var.github_repository
  ecr_repository_arns = values(module.ecr.repository_arns)
  eks_cluster_arn     = module.eks.cluster_arn
}
