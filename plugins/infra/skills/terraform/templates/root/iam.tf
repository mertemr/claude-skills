# This service's own execution role: the one principal allowed to read its secret. Granting this on a
# shared execution role would let every service read every other service's secrets.
data "aws_iam_policy_document" "ecs_tasks_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "execution" {
  name               = "${var.service}-${var.environment}-execution"
  assume_role_policy = data.aws_iam_policy_document.ecs_tasks_assume.json
}

resource "aws_iam_role_policy_attachment" "execution" {
  role       = aws_iam_role.execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

data "aws_iam_policy_document" "read_own_secret" {
  statement {
    actions   = ["secretsmanager:GetSecretValue"]
    resources = [data.aws_secretsmanager_secret.service.arn]
  }

  # Only when the secret uses a customer-managed key.
  dynamic "statement" {
    for_each = data.aws_secretsmanager_secret.service.kms_key_id == null ? [] : [data.aws_secretsmanager_secret.service.kms_key_id]
    content {
      actions   = ["kms:Decrypt"]
      resources = [statement.value]
    }
  }
}

resource "aws_iam_role_policy" "read_own_secret" {
  name   = "read-own-secret"
  role   = aws_iam_role.execution.id
  policy = data.aws_iam_policy_document.read_own_secret.json
}
