import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { supplierService } from '@/services/supplier.service';
import { useToast } from '@/contexts/ToastContext';
import { supplierSchema } from '@/utils/validation';
import { getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { FormSection } from '@/components/ui/FormSection';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { FormSkeleton } from '@/components/ui/Skeleton';

type FormValues = z.infer<typeof supplierSchema>;

export default function SupplierForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const { data: existing, isLoading } = useQuery({
    queryKey: ['supplier', id],
    queryFn: () => supplierService.getById(id!),
    enabled: isEdit,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(supplierSchema),
    defaultValues: {
      supplier_code: '',
      name: '',
      phone: '',
      email: '',
      address: '',
      city: '',
      state: '',
      pincode: '',
      gstin: '',
    },
  });

  useEffect(() => {
    if (existing) {
      reset({
        supplier_code: existing.supplier_code,
        name: existing.name,
        phone: existing.phone ?? '',
        email: existing.email ?? '',
        address: existing.address ?? '',
        city: existing.city ?? '',
        state: existing.state ?? '',
        pincode: existing.pincode ?? '',
        gstin: existing.gstin ?? '',
      });
    }
  }, [existing, reset]);

  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      const payload = {
        ...values,
        phone: values.phone || null,
        email: values.email || null,
        address: values.address || null,
        city: values.city || null,
        state: values.state || null,
        pincode: values.pincode || null,
        gstin: values.gstin ? values.gstin.toUpperCase() : null,
      };
      return isEdit
        ? supplierService.update(id!, payload)
        : supplierService.create(payload);
    },
    onSuccess: () => {
      toast.success(isEdit ? 'Supplier updated' : 'Supplier created');
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      navigate('/suppliers');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to save supplier')),
  });

  if (isEdit && isLoading) return <FormSkeleton />;

  return (
    <div className="space-y-5 max-w-3xl">
      <PageHeader
        title={isEdit ? 'Edit Supplier' : 'Add Supplier'}
        subtitle="Vendor contact details, address, and GST registration"
        breadcrumbs={[
          { label: 'Inventory' },
          { label: 'Suppliers', to: '/suppliers' },
          { label: isEdit ? 'Edit' : 'New Supplier' },
        ]}
        backTo="/suppliers"
      />

      <FormSection step={1} title="Supplier Profile & GST Details">
        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Supplier Code *"
              placeholder="SUP-004"
              disabled={isEdit}
              error={errors.supplier_code?.message}
              {...register('supplier_code')}
            />
            <Input
              label="Supplier Name *"
              placeholder="Spice Traders"
              error={errors.name?.message}
              {...register('name')}
            />
            <Input
              label="Phone"
              placeholder="9444222004"
              error={errors.phone?.message}
              {...register('phone')}
            />
            <Input
              label="Email"
              type="email"
              placeholder="supplier@example.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Address</label>
              <textarea
                rows={2}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                {...register('address')}
              />
            </div>
            <Input label="City" placeholder="Chennai" error={errors.city?.message} {...register('city')} />
            <Input label="State" placeholder="Tamil Nadu" error={errors.state?.message} {...register('state')} />
            <Input label="Pincode" placeholder="600032" error={errors.pincode?.message} {...register('pincode')} />
            <Input label="GSTIN" placeholder="33AADCF1234R1Z5" error={errors.gstin?.message} {...register('gstin')} />
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => navigate('/suppliers')}>Cancel</Button>
            <Button type="submit" loading={mutation.isPending}>
              {isEdit ? 'Save Changes' : 'Create Supplier'}
            </Button>
          </div>
        </form>
      </FormSection>
    </div>
  );
}
