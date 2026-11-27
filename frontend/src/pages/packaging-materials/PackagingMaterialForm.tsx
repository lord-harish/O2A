import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { packagingMaterialService } from '@/services/packagingMaterial.service';
import { useToast } from '@/contexts/ToastContext';
import { packagingMaterialSchema, VALID_UNITS } from '@/utils/validation';
import { getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { FormSection } from '@/components/ui/FormSection';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { FormSkeleton } from '@/components/ui/Skeleton';

type FormValues = z.infer<typeof packagingMaterialSchema>;

export default function PackagingMaterialForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const { data: existing, isLoading } = useQuery({
    queryKey: ['packaging-material', id],
    queryFn: () => packagingMaterialService.getById(id!),
    enabled: isEdit,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(packagingMaterialSchema),
    defaultValues: {
      material_code: '',
      name: '',
      description: '',
      base_unit: 'piece',
      reorder_level: 0,
    },
  });

  useEffect(() => {
    if (existing) {
      reset({
        material_code: existing.material_code,
        name: existing.name,
        description: existing.description ?? '',
        base_unit: existing.base_unit as FormValues['base_unit'],
        reorder_level: existing.reorder_level,
      });
    }
  }, [existing, reset]);

  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      const payload = {
        ...values,
        description: values.description || null,
      };
      return isEdit
        ? packagingMaterialService.update(id!, payload)
        : packagingMaterialService.create(payload);
    },
    onSuccess: () => {
      toast.success(isEdit ? 'Packaging material updated' : 'Packaging material created');
      queryClient.invalidateQueries({ queryKey: ['packaging-materials'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      navigate('/packaging-materials');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to save packaging material')),
  });

  if (isEdit && isLoading) return <FormSkeleton />;

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader
        title={isEdit ? 'Edit Packaging Material' : 'Add Packaging Material'}
        subtitle="Packaging SKU code, base unit, and stock reorder threshold"
        breadcrumbs={[
          { label: 'Inventory' },
          { label: 'Packaging Materials', to: '/packaging-materials' },
          { label: isEdit ? 'Edit' : 'New Packaging' },
        ]}
        backTo="/packaging-materials"
      />

      <FormSection step={1} title="Packaging Material Details">
        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Material Code *"
              placeholder="PKG-005"
              disabled={isEdit}
              error={errors.material_code?.message}
              {...register('material_code')}
            />
            <Select
              label="Base Unit *"
              error={errors.base_unit?.message}
              options={VALID_UNITS.map((u) => ({ value: u, label: u }))}
              {...register('base_unit')}
            />
            <div className="sm:col-span-2">
              <Input
                label="Material Name *"
                placeholder="200 g Pouch"
                error={errors.name?.message}
                {...register('name')}
              />
            </div>
            <Input
              label="Reorder Level *"
              type="number"
              step="0.01"
              error={errors.reorder_level?.message}
              {...register('reorder_level')}
            />
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
              <textarea
                rows={2}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                {...register('description')}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => navigate('/packaging-materials')}>Cancel</Button>
            <Button type="submit" loading={mutation.isPending}>
              {isEdit ? 'Save Changes' : 'Create Packaging Material'}
            </Button>
          </div>
        </form>
      </FormSection>
    </div>
  );
}
