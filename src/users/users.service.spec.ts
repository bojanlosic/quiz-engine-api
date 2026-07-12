import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

describe('UsersService', () => {
  const repository = {
    findOneBy: jest.fn(),
  };
  const service = new UsersService(repository as unknown as Repository<User>);

  beforeEach(() => jest.clearAllMocks());

  it('normalizes email addresses', () => {
    expect(service.normalizeEmail('  User.Name@Example.COM ')).toBe(
      'user.name@example.com',
    );
  });

  it('looks users up by normalized email', async () => {
    repository.findOneBy.mockResolvedValue(null);

    await service.findByEmail('  User@Example.COM ');

    expect(repository.findOneBy).toHaveBeenCalledWith({
      email: 'user@example.com',
    });
  });
});
