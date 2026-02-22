using GitInsight.Domain.Enums;

namespace GitInsight.Domain.ValueObjects;

public sealed record FolderFilterRule(string FieldName, FilterOperator Operator, string Value);
