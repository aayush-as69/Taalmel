create table if not exists users(name text primary key, password text not null, teacher boolean default false);
create table if not exists sessions(token text primary key, who text references users, expires timestamptz default now()+interval '8 hours');
create table if not exists classes(id serial primary key, owner text references users, title text not null, invite text unique, expires timestamptz, archived boolean default false);
create table if not exists members(cid int references classes on delete cascade, who text references users, primary key(cid,who));
create table if not exists tasks(id serial primary key,cid int references classes on delete cascade, lesson text, content jsonb, due timestamptz, maximum int);
create table if not exists recipients(task int references tasks on delete cascade, who text references users, primary key(task,who));
create table if not exists attempts(id serial primary key, task int, who text, nonce text, answers text, score int, mastery boolean, submitted timestamptz default now(), feedback text default '', unique(who,nonce),foreign key(task,who) references recipients on delete cascade);
create table if not exists decisions(task int,who text,nonce text,position int check(position between 0 and 8),choice text check(choice in ('1','0','-')),answered timestamptz default now(),primary key(task,who,nonce,position),foreign key(task,who) references recipients on delete cascade);
alter table recipients add column if not exists active text;
alter table tasks add column if not exists released boolean not null default true;
alter table tasks add column if not exists hindi jsonb;
alter table tasks add column if not exists variant text not null default 'k4';
alter table tasks add column if not exists language text not null default 'en';
alter table tasks add column if not exists hints boolean not null default false;
alter table recipients add column if not exists assisted boolean not null default false;
alter table attempts add column if not exists assisted boolean not null default false;
alter table attempts add column if not exists breakdown jsonb;

-- Short-lived per-operation counters shared by all classroom processes.
create table if not exists request_limits (
    address inet not null,
    operation text not null,
    expires timestamptz not null,
    hits integer not null,
    primary key (address, operation)
);
create index if not exists request_limits_expiry on request_limits(expires);
create index if not exists sessions_expiry on sessions(expires);
