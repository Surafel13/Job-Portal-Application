// Runs once on fresh MongoDB initialization when /data/db is empty.
// Creates a least-privilege application user scoped strictly to MONGO_INITDB_DATABASE.

const dbName = process.env.MONGO_INITDB_DATABASE || "jobportal";
const appUser = process.env.MONGO_APP_USER;
const appPassword = process.env.MONGO_APP_PASSWORD;

if (!appUser || !appPassword) {
  throw new Error("MONGO_APP_USER and MONGO_APP_PASSWORD must be provided");
}

const appDb = db.getSiblingDB(dbName);

if (!appDb.getUser(appUser)) {
  appDb.createUser({
    user: appUser,
    pwd: appPassword,
    roles: [{ role: "readWrite", db: dbName }],
  });
  print(`[init-mongo] Created application user '${appUser}' on database '${dbName}'.`);
} else {
  print(`[init-mongo] Application user '${appUser}' already exists on database '${dbName}'.`);
}
