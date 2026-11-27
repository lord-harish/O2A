import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { bomService } from '@/services/bom.service';
import { packagingMaterialService } from '@/services/packagingMaterial.service';
import { productService } from '@/services/product.service';
import { rawMaterialService } from '@/services/rawMaterial.service';
import { useToast } from '@/contexts/ToastContext';
import { bomSchema, VALID_UNITS } from '@/utils/validation';
import { getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { FormSection } from '@/components/ui/FormSection';
import { PlusIcon } from '@/components/ui/Icons';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { FormSkeleton } from '@/components/ui/Skeleton';

type FormValues = z.infer<typeof bomSchema>;

export default function BomForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const { data: existing, isLoading: loadingBom } = useQuery({
    queryKey: ['bom', id],
    queryFn: () => bomService.getById(id!),
    enabled: isEdit,
  });

  const { data: productsData } = useQuery({
    queryKey: ['products-all'],
    queryFn: () => productService.getAll({ is_active: true, page: 1, page_size: 100 }),
  });

  const { data: rawMaterialsData } = useQuery({
    queryKey: ['raw-materials-all'],
    queryFn: () => rawMaterialService.getAll({ is_active: true, page: 1, page_size: 100 }),
  });

  const { data: packagingData } = useQuery({
    queryKey: ['packaging-materials-all'],
    queryFn: () => packagingMaterialService.getAll({ is_active: true, page: 1, page_size: 100 }),
  });

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(bomSchema),
    defaultValues: {
      bom_code: '',
      product_id: '',
      batch_size: 50,
      batch_unit: 'kg',
      expected_output: 200,
      output_unit: 'packet',
      items: [
        { material_type: 'RAW_MATERIAL', material_id: '', quantity: 1, unit: 'kg' },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  useEffect(() => {
    if (existing) {
      reset({
        bom_code: existing.bom_code,
        product_id: existing.product_id,
        batch_size: existing.batch_size,
        batch_unit: existing.batch_unit as FormValues['batch_unit'],
        expected_output: existing.expected_output,
        output_unit: existing.output_unit as FormValues['output_unit'],
        items: existing.items.map((item) => ({
          material_type: item.material_type,
          material_id: item.material_id,
          quantity: item.quantity,
          unit: item.unit as FormValues['items'][number]['unit'],
        })),
      });
    }
  }, [existing, reset]);

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      isEdit
        ? bomService.update(id!, {
            batch_size: values.batch_size,
            batch_unit: values.batch_unit,
            expected_output: values.expected_output,
            output_unit: values.output_unit,
            items: values.items,
          })
        : bomService.create(values),
    onSuccess: (saved) => {
      toast.success(isEdit ? 'BOM updated successfully' : 'BOM created successfully');
      queryClient.invalidateQueries({ queryKey: ['boms'] });
      queryClient.invalidateQueries({ queryKey: ['bom', saved.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      navigate(`/bom/${saved.id}`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to save BOM')),
  });

  if (isEdit && loadingBom) {
    return <FormSkeleton />;
  }

  const products = productsData?.items ?? [];
  const rawMaterials = rawMaterialsData?.items ?? [];
  const packagingMaterials = packagingData?.items ?? [];
  const watchedItems = watch('items');

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader
        title={isEdit ? `Edit BOM (${existing?.bom_code})` : 'Create BOM'}
        subtitle="Define standard batch quantities and recipe material requirements"
        breadcrumbs={[
          { label: 'Production' },
          { label: 'BOM Master', to: '/bom' },
          { label: isEdit ? existing?.bom_code || 'Edit' : 'New BOM' },
        ]}
        backTo="/bom"
      />

      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-5">
        <FormSection step={1} title="BOM Header & Yield">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="BOM Code *"
              placeholder="BOM-MUR-200-V1"
              disabled={isEdit}
              error={errors.bom_code?.message}
              {...register('bom_code')}
            />
            <Select
              label="Finished Product *"
              disabled={isEdit}
              placeholder="Select a product"
              error={errors.product_id?.message}
              options={products.map((p) => ({
                value: p.id,
                label: `${p.product_code} - ${p.name} (${p.pack_size || ''})`,
              }))}
              {...register('product_id')}
            />
            <Input
              label="Batch Size *"
              type="number"
              step="0.01"
              error={errors.batch_size?.message}
              {...register('batch_size')}
            />
            <Select
              label="Batch Unit *"
              error={errors.batch_unit?.message}
              options={VALID_UNITS.map((u) => ({ value: u, label: u }))}
              {...register('batch_unit')}
            />
            <Input
              label="Expected Output *"
              type="number"
              step="0.01"
              error={errors.expected_output?.message}
              {...register('expected_output')}
            />
            <Select
              label="Output Unit *"
              error={errors.output_unit?.message}
              options={VALID_UNITS.map((u) => ({ value: u, label: u }))}
              {...register('output_unit')}
            />
          </div>
        </FormSection>

        <FormSection
          step={2}
          title="Recipe Ingredients & Packaging"
          actions={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                append({
                  material_type: 'RAW_MATERIAL',
                  material_id: '',
                  quantity: 1,
                  unit: 'kg',
                })
              }
            >
              <PlusIcon className="w-4 h-4" />
              Add Item
            </Button>
          }
        >
          {errors.items?.root?.message && (
            <p className="mb-3 text-sm text-red-600">{errors.items.root.message}</p>
          )}
          <div className="space-y-3">
            {fields.map((field, index) => {
              const currentType = watchedItems?.[index]?.material_type ?? 'RAW_MATERIAL';
              const materialOptions =
                currentType === 'RAW_MATERIAL'
                  ? rawMaterials.map((rm) => ({
                      value: rm.id,
                      label: `${rm.material_code} - ${rm.name}`,
                    }))
                  : packagingMaterials.map((pm) => ({
                      value: pm.id,
                      label: `${pm.material_code} - ${pm.name}`,
                    }));

              return (
                <div
                  key={field.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start p-3 rounded-md bg-slate-50 border border-slate-200"
                >
                  <div className="sm:col-span-3">
                    <Select
                      label="Type"
                      value={currentType}
                      onChange={(e) => {
                        const newType = e.target.value as 'RAW_MATERIAL' | 'PACKAGING';
                        setValue(`items.${index}.material_type`, newType);
                        setValue(`items.${index}.material_id`, '');
                        setValue(`items.${index}.unit`, newType === 'PACKAGING' ? 'piece' : 'kg');
                      }}
                      options={[
                        { value: 'RAW_MATERIAL', label: 'Raw Material' },
                        { value: 'PACKAGING', label: 'Packaging' },
                      ]}
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <Select
                      label="Material"
                      placeholder="Select material"
                      error={errors.items?.[index]?.material_id?.message}
                      options={materialOptions}
                      {...register(`items.${index}.material_id`)}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      label="Quantity"
                      type="number"
                      step="0.0001"
                      error={errors.items?.[index]?.quantity?.message}
                      {...register(`items.${index}.quantity`)}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Select
                      label="Unit"
                      error={errors.items?.[index]?.unit?.message}
                      options={VALID_UNITS.map((u) => ({ value: u, label: u }))}
                      {...register(`items.${index}.unit`)}
                    />
                  </div>
                  <div className="sm:col-span-1 sm:pt-6 flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={fields.length <= 1}
                      onClick={() => remove(index)}
                      className="text-red-600"
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </FormSection>

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => navigate('/bom')}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {isEdit ? 'Save BOM Changes' : 'Create BOM'}
          </Button>
        </div>
      </form>
    </div>
  );
}
