import { service } from './service';
import type { Policy } from './gate';
import { migrate } from './schema';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { guard, fail } from './driver';
import { profileRoot, managed, pin } from './paths';
import { initialize, openExisting } from './schema';
import { repository } from './repository';

const label = z
  .string()
  .regex(/\S/)
  .max(256)
  .refine((v) => !v.includes('\0'));
export function registry(root: string, mode: 'create' | 'open', policy?: Policy) {
  return guard(() => {
    const profile = profileRoot(root);
    const file = managed(profile, undefined, mode === 'create');
    if (mode === 'create') initialize(file);
    const verify = pin(profile);
    const db = openExisting(file);
    const transaction = <T>(write: boolean, fn: () => T) =>
      guard(() => {
        verify();
        return db.transaction(write, fn);
      });
    const get = (id: string) => db.one('SELECT * FROM workspaces WHERE id=?', id);
    function finish(id: string, name: string) {
      verify();
      const probe = openExisting(managed(profile, id), id);
      probe.close();
      transaction(true, () => {
        const item = get(id);
        if (!item)
          db.run("INSERT INTO workspaces VALUES(?,?,'ready','managed')", id, label.parse(name));
        else if (item.state === 'pending')
          db.run("UPDATE workspaces SET state='ready' WHERE id=?", id);
        else fail('REVISION_CONFLICT');
      });
      return id;
    }
    return {
      close() {
        guard(() => db.close());
      },
      list() {
        return transaction(false, () =>
          db.all('SELECT id,label,state,location FROM workspaces ORDER BY id'),
        );
      },
      create(name: string) {
        return guard(() => {
          const id = randomUUID();
          transaction(true, () =>
            db.run("INSERT INTO workspaces VALUES(?,?,'pending','managed')", id, label.parse(name)),
          );
          initialize(managed(profile, id, true), id);
          return finish(id, name);
        });
      },
      register(id: string, name: string) {
        return guard(() => finish(z.uuid().parse(id), name));
      },
      rename(id: string, name: string) {
        transaction(true, () => {
          if (
            !db.run(
              'UPDATE workspaces SET label=? WHERE id=?',
              label.parse(name),
              z.uuid().parse(id),
            ).changes
          )
            fail('NOT_FOUND');
        });
      },
      memory(id: string) {
        return guard(() => {
          const file = managed(profile, id);
          const entry = transaction(false, () => get(id));
          if (entry?.state !== 'ready' || entry.location !== 'managed') fail('ACCESS_DENIED');
          const connection = openExisting(file, id);
          try {
            if (connection.scalar('PRAGMA user_version') !== 3)
              migrate(connection, file, id, undefined, 3);
            return service(connection, profile, id, policy);
          } catch (e) {
            connection.close();
            throw e;
          }
        });
      },
      open(id: string) {
        return guard(() => {
          const file = managed(profile, id);
          const entry = transaction(false, () => get(id));
          if (!entry || entry.state !== 'ready') fail('NOT_FOUND');
          if (entry.location !== 'managed') fail('UNSAFE_PATH');
          const connection = openExisting(file, id);
          try {
            return repository(connection, profile, id);
          } catch (e) {
            connection.close();
            throw e;
          }
        });
      },
    };
  });
}
