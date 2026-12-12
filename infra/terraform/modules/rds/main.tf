resource "aws_kms_key" "rds" {
  description             = "KMS key for ${var.name_prefix} RDS and Secrets Manager"
  deletion_window_in_days = 7
  enable_key_rotation     = true
}

resource "aws_kms_alias" "rds" {
  name          = "alias/${var.name_prefix}-rds"
  target_key_id = aws_kms_key.rds.id
}

# Least-privilege SG: strictly allows PostgreSQL traffic only from EKS nodes & control plane
resource "aws_security_group" "rds" {
  name        = "${var.name_prefix}-rds-sg"
  description = "Allow PostgreSQL access exclusively from the EKS cluster and worker nodes"
  vpc_id      = var.vpc_id

  ingress {
    description = "PostgreSQL from EKS managed nodes"
    from_port   = 5432
    to_port     = 5432
    protocol    = "tcp"
    security_groups = [
      var.eks_node_security_group_id,
      var.eks_cluster_security_group_id,
    ]
  }

  egress {
    description = "Allow outbound responses"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "random_password" "db" {
  length           = 24
  special          = true
  override_special = "_-"
}

resource "aws_db_instance" "postgres" {
  identifier                 = "${var.name_prefix}-postgres"
  engine                     = "postgres"
  engine_version             = "16.4"
  instance_class             = "db.t4g.micro"
  allocated_storage          = 20
  max_allocated_storage      = 100
  storage_type               = "gp3"
  storage_encrypted          = true
  kms_key_id                 = aws_kms_key.rds.arn
  db_name                    = "pulsegate"
  username                   = "pulsegate_admin"
  password                   = random_password.db.result
  port                       = 5432
  publicly_accessible        = false
  db_subnet_group_name       = var.database_subnet_group_name
  vpc_security_group_ids     = [aws_security_group.rds.id]
  backup_retention_period    = 7
  auto_minor_version_upgrade = true
  skip_final_snapshot        = true
}

resource "aws_secretsmanager_secret" "db_dsn" {
  name                    = "${var.name_prefix}/rds/database-url"
  description             = "PulseGate PostgreSQL SQLAlchemy connection string"
  kms_key_id              = aws_kms_key.rds.arn
  recovery_window_in_days = 0
}

resource "aws_secretsmanager_secret_version" "db_dsn" {
  secret_id = aws_secretsmanager_secret.db_dsn.id
  secret_string = jsonencode({
    DATABASE_URL = "postgresql+psycopg://${aws_db_instance.postgres.username}:${random_password.db.result}@${aws_db_instance.postgres.address}:${aws_db_instance.postgres.port}/${aws_db_instance.postgres.db_name}"
  })
}
