import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { userService } from '@/services/user.service';
import { useToast } from '@/contexts/ToastContext';
import type { User } from '@/types';
import { getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FilterBar } from '@/components/ui/FilterBar';
import { PlusIcon } from '@/components/ui/Icons';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { StatusToggle } from '@/components/ui/StatusToggle';
import { Table, type TableColumn } from '@/components/ui/Table';

export default function UsersPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState<User | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('SALESMAN');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['users', search],
    queryFn: () => userService.getAll({ search: search || undefined, page: 1, page_size: 50 }),
  });

  const { data: rolesData } = useQuery({
    queryKey: ['roles'],
    queryFn: userService.getRoles,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      userService.create({
        name,
        email,
        phone: phone || undefined,
        password,
        roles: [role],
      }),
    onSuccess: () => {
      toast.success('User created successfully');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setModalOpen(false);
      setName('');
      setEmail('');
      setPhone('');
      setPassword('');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to create user')),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      userService.updateStatus(id, is_active),
    onSuccess: () => {
      toast.success('User status updated');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setStatusTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to update user status')),
  });

  const columns: TableColumn<User>[] = [
    { key: 'name', header: 'Name' },
    { key: 'email', header: 'Email' },
    { key: 'phone', header: 'Phone', render: (u) => u.phone || '-' },
    {
      key: 'roles',
      header: 'Role',
      render: (u) => (
        <div className="flex gap-1">
          {u.roles.map((r) => (
            <Badge key={r} variant="info">
              {r}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: 'firebase_uid',
      header: 'Firebase Auth',
      render: (u) => (
        <Badge variant={u.firebase_uid ? 'success' : 'default'}>
          {u.firebase_uid ? 'Linked' : 'Not Linked'}
        </Badge>
      ),
    },
    {
      key: 'is_active',
      header: 'Status',
      render: (u) => (
        <StatusToggle
          isActive={u.is_active}
          onToggle={() => setStatusTarget(u)}
        />
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="User Management"
        subtitle="Manage role-based accounts and authentication status"
        breadcrumbs={[{ label: 'Administration' }, { label: 'Users' }]}
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <PlusIcon className="w-4 h-4" />
            Add User
          </Button>
        }
      />

      <FilterBar label="Search">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search users by name or email..."
        />
      </FilterBar>

      {error && (
        <ErrorAlert
          message={getApiErrorMessage(error, 'Failed to load users')}
          onRetry={() => void refetch()}
        />
      )}

      <Table
        columns={columns}
        data={data?.items ?? []}
        loading={isLoading}
        emptyMessage="No users found."
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create New User"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Full Name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            label="Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <Input
            label="Password"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Select
            label="Role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            options={(rolesData ?? [
              { id: '1', name: 'ADMIN', description: '' },
              { id: '2', name: 'SALESMAN', description: '' },
              { id: '3', name: 'PRODUCTION', description: '' },
              { id: '4', name: 'ACCOUNTANT', description: '' },
              { id: '5', name: 'OWNER', description: '' },
              { id: '6', name: 'AUDITOR', description: '' },
            ]).map((r) => ({ value: r.name, label: r.name }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Create User
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={() => {
          if (statusTarget) {
            statusMutation.mutate({
              id: statusTarget.id,
              is_active: !statusTarget.is_active,
            });
          }
        }}
        title={statusTarget?.is_active ? 'Deactivate User' : 'Activate User'}
        message={`Are you sure you want to ${statusTarget?.is_active ? 'deactivate' : 'activate'} ${statusTarget?.name}?`}
        confirmText={statusTarget?.is_active ? 'Deactivate' : 'Activate'}
        variant={statusTarget?.is_active ? 'danger' : 'warning'}
        loading={statusMutation.isPending}
      />
    </div>
  );
}
