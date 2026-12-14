# --- build ---------------------------------------------------------------
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY TennisPro.Api.csproj .
RUN dotnet restore
COPY . .
RUN dotnet publish -c Release -o /app --no-restore

# --- run -----------------------------------------------------------------
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
# SQLite file lives in /tmp so the non-root user can write it. It is rebuilt
# from the bundled seed on every start, so nothing is lost when the box restarts.
ENV ASPNETCORE_ENVIRONMENT=Production \
    ConnectionStrings__Tennis="Data Source=/tmp/tennis.db" \
    PORT=8080
EXPOSE 8080
USER $APP_UID
ENTRYPOINT ["dotnet", "TennisPro.Api.dll"]
