import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { rawMaterialService } from '@/services/rawMaterial.service';
import { useToast } from '@/contexts/ToastContext';
import { rawMaterialSchema, VALID_UNITS } from '@/utils/validation';
import { getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { FormSection } from '@/components/ui/FormSection';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { FormSkeleton } from '@/components/ui/Skeleton';

type FormValues = z.infer<typeof rawMaterialSchema>;

export default function RawMaterialForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const { data: existing, isLoading } = useQuery({
    queryKey: ['raw-material', id],
    queryFn: () => rawMaterialService.getById(id!),
    enabled: isEdit,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(rawMaterialSchema),
    defaultValues: {
      material_code: '',
      name: '',
      description: '',
      category: '',
      base_unit: 'g',
      reorder_level: 0,
    },
  });

  useEffect(() => {
    if (existing) {
      reset({
        material_code: existing.material_code,
        name: existing.name,
        description: existing.description ?? '',
        category: existing.category ?? '',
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
        category: values.category || null,
      };
      return isEdit
        ? rawMaterialService.update(id!, payload)
        : rawMaterialService.create(payload);
    },
    onSuccess: () => {
      toast.success(isEdit ? 'Raw material updated' : 'Raw material created');
      queryClient.invalidateQueries({ queryKey: ['raw-materials'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      navigate('/raw-materials');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to save raw material')),
  });

  if (isEdit && isLoading) return <FormSkeleton />;

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader
        title={isEdit ? 'Edit Raw Material' : 'Add Raw Material'}
        subtitle="Ingredient code, base measurement unit, and reorder threshold"
        breadcrumbs={[
          { label: 'Inventory' },
          { label: 'Raw Materials', to: '/raw-materials' },
          { label: isEdit ? 'Edit' : 'New Material' },
        ]}
        backTo="/raw-materials"
      />

      <FormSection step={1} title="Raw Material Details">
        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Material Code *"
              placeholder="RM-006"
              disabled={isEdit}
              error={errors.material_code?.message}
              {...register('material_code')}
            />
            <Input
              label="Category"
              placeholder="Grain / Oil / Spice"
              error={errors.category?.message}
              {...register('category')}
            />
            <div className="sm:col-span-2">
              <Input
                label="Material Name *"
                placeholder="Flour"
                error={errors.name?.message}
                {...register('name')}
              />
            </div>
            <Select
              label="Base Unit *"
              error={errors.base_unit?.message}
              options={VALID_UNITS.map((u) => ({ value: u, label: u }))}
              {...register('base_unit')}
            />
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
            <Button variant="secondary" onClick={() => navigate('/raw-materials')}>Cancel</Button>
            <Button type="submit" loading={mutation.isPending}>
              {isEdit ? 'Save Changes' : 'Create Raw Material'}
            </Button>
          </div>
        </form>
      </FormSection>
    </div>
  );
}
