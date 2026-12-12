variable "name_prefix" {
  type = string
}

variable "vpc_id" {
  type = string
}

variable "database_subnet_group_name" {
  type = string
}

variable "eks_node_security_group_id" {
  type = string
}

variable "eks_cluster_security_group_id" {
  type = string
}
