-- One row per JSON document, with a key like "users/<id>/connections.json". The "C" order lets
-- the primary key also find everything in a folder.
create table if not exists documents (
  key text collate "C" primary key,
  value text not null,
  version integer not null default 1
)
