namespace api.Shared;

public sealed record ApiResponse(int StatusCode, string Message);

public sealed record ApiErrorResponse(int StatusCode, string Message, string? Details = null);

public sealed record PagedResponse<T>(int PageNumber, int PageSize, int TotalCount, IReadOnlyList<T> Data);
