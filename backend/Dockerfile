FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY ["backend/api.csproj", "backend/"]
RUN dotnet restore "backend/api.csproj"

COPY ["backend/", "backend/"]
WORKDIR "/src/backend"
RUN dotnet publish "api.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app

RUN mkdir -p /app/wwwroot/images && chown -R $APP_UID:$APP_UID /app
EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080

COPY --from=build --chown=$APP_UID:$APP_UID /app/publish .
USER $APP_UID

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD bash -c 'exec 3<>/dev/tcp/127.0.0.1/8080 && printf "GET /health HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n" >&3 && grep -q "200 OK" <&3' || exit 1

ENTRYPOINT ["dotnet", "api.dll"]
