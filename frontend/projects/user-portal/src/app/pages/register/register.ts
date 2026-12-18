import { Component, ElementRef, HostListener, ViewChild, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { allCountries } from 'country-telephone-data';
import { AsYouType, CountryCode, isPossiblePhoneNumber, isValidPhoneNumber } from 'libphonenumber-js';
import { State, IState } from 'country-state-city';
import { ApiProblem, AuthService, MyLesenRecord, allFieldErrors, passwordPolicyError, problemMessage } from 'shared-ui';

/** MyLesen uses the Malay state names; the state list uses these English ones. */
const STATE_ALIASES: Record<string, string> = { melaka: 'malacca', 'pulau pinang': 'penang' };

interface CompanyRecord {
  myLesenNo?: string;
  company: string;
  addressLine1: string;
  addressLine2?: string;
  postcode: string;
  city: string;
  state: string;
  countryIso: string;
}

@Component({
  selector: 'app-register',
  imports: [FormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.css'
})
export class Register {
  @ViewChild('phoneWrapper') phoneWrapper!: ElementRef;
  @ViewChild('countryWrapper') countryWrapper!: ElementRef;
  @ViewChild('companyWrapper') companyWrapper?: ElementRef;
  @ViewChild('companyInput') companyInput?: ElementRef<HTMLInputElement>;

  // Stepper state (1 = Company Details, 2 = Personal & Account Details)
  protected readonly currentStep = signal<1 | 2>(1);
  protected readonly step1Error = signal('');

  protected readonly isSubmitted = signal(false);
  protected readonly busy = signal(false);
  protected readonly formError = signal('');
  protected readonly resendNotice = signal('');

  private readonly auth = inject(AuthService);
  protected readonly verificationEmailSent = signal(true);

  // Existing companies for the autocomplete. Still sample data: there is no endpoint for it yet.
  private readonly mockExistingCompanies: CompanyRecord[] = [
    {
      company: 'Ansell N.P. Sdn Bhd (Kilang 1)',
      addressLine1: 'Lot 80, Air Keroh Industrial Estate',
      addressLine2: 'Kilang 1',
      postcode: '75450',
      city: 'Melaka',
      state: 'Melaka',
      countryIso: 'MY'
    },
    {
      company: 'Ansell N.P. Sdn Bhd (Kilang 2)',
      addressLine1: 'Lot 16, Persiaran Perusahaan, Seksyen 23',
      addressLine2: 'Kilang 2',
      postcode: '40300',
      city: 'Shah Alam',
      state: 'Selangor',
      countryIso: 'MY'
    },
    {
      company: 'Top Glove Sdn Bhd (Factory 9)',
      addressLine1: 'Lot 4969, Jalan Teratai, Batu 6',
      addressLine2: 'Off Jalan Meru',
      postcode: '41050',
      city: 'Klang',
      state: 'Selangor',
      countryIso: 'MY'
    }
  ];

  // MyLesen No. lookup state
  myLesenSearchNo = '';
  protected readonly myLesenBusy = signal(false);
  protected readonly myLesenMessage = signal('');
  protected readonly myLesenError = signal('');
  protected readonly hasMyLesenLinked = signal(false);
  /** The address exactly as MyLesen holds it, shown so the customer can check the split fields. */
  protected readonly myLesenAddress = signal('');
  private linkedMyLesenNo: string | null = null;

  // Company Autocomplete state
  protected readonly isCompanyDropdownOpen = signal(false);
  private readonly companyQuerySignal = signal('');
  protected readonly filteredCompanies = computed(() => {
    const q = this.companyQuerySignal().trim().toLowerCase();
    if (!q) return [];
    return this.mockExistingCompanies.filter((c) =>
      c.company.toLowerCase().includes(q)
    );
  });

  isDialDropdownOpen = false;
  dialSearchQuery = '';

  isCountryDropdownOpen = false;
  countrySearchQuery = '';

  availableStates: IState[] = State.getStatesOfCountry('MY');

  countryList = allCountries
    .map((c: any) => ({
      name: c.name.replace(/\s*\(.*?\)\s*/g, '').trim(),
      code: `+${c.dialCode}`,
      iso: c.iso2.toUpperCase() as CountryCode,
      isoLower: c.iso2.toLowerCase()
    }))
    .sort((a: any, b: any) => a.name.localeCompare(b.name));

  get filteredDialCountries() {
    const q = this.dialSearchQuery.trim().toLowerCase();
    if (!q) return this.countryList;
    return this.countryList.filter(
      (c: any) =>
        c.name.toLowerCase().includes(q) ||
        c.code.includes(q) ||
        c.isoLower.includes(q)
    );
  }

  get filteredCountries() {
    const q = this.countrySearchQuery.trim().toLowerCase();
    if (!q) return this.countryList;
    return this.countryList.filter(
      (c: any) => c.name.toLowerCase().includes(q) || c.isoLower.includes(q)
    );
  }

  formData = {
    firstName: '',
    lastName: '',
    email: '',
    selectedIso: 'MY' as CountryCode,
    selectedIsoLower: 'my',
    dialCode: '+60',
    contactNumber: '',
    company: '',
    addressLine1: '',
    addressLine2: '',
    postcode: '',
    city: '',
    state: '',
    country: 'Malaysia',
    password: '',
    confirmPassword: ''
  };

  @HostListener('document:click', ['$event'])
  clickout(event: Event) {
    if (
      this.isDialDropdownOpen &&
      this.phoneWrapper &&
      !this.phoneWrapper.nativeElement.contains(event.target)
    ) {
      this.isDialDropdownOpen = false;
    }

    if (
      this.isCountryDropdownOpen &&
      this.countryWrapper &&
      !this.countryWrapper.nativeElement.contains(event.target)
    ) {
      this.isCountryDropdownOpen = false;
    }

    if (
      this.isCompanyDropdownOpen() &&
      this.companyWrapper &&
      !this.companyWrapper.nativeElement.contains(event.target)
    ) {
      this.isCompanyDropdownOpen.set(false);
    }
  }

  toggleDialDropdown(event: Event) {
    event.stopPropagation();
    this.isDialDropdownOpen = !this.isDialDropdownOpen;
    this.isCountryDropdownOpen = false;
    if (this.isDialDropdownOpen) {
      this.dialSearchQuery = '';
    }
  }

  selectDialCountry(c: any) {
    this.formData.selectedIso = c.iso;
    this.formData.selectedIsoLower = c.isoLower;
    this.formData.dialCode = c.code;
    this.isDialDropdownOpen = false;
    this.reformatPhone();
  }

  selectCountry(c: any) {
    const prevIso = this.formData.selectedIso;
    this.formData.country = c.name;
    this.formData.selectedIso = c.iso;
    this.formData.selectedIsoLower = c.isoLower;
    this.formData.dialCode = c.code;
    this.isCountryDropdownOpen = false;

    if (prevIso !== c.iso) {
      this.availableStates = State.getStatesOfCountry(c.iso);
      this.formData.state = '';
    }
    this.reformatPhone();
  }

  onPhoneInput(event: Event) {
    const input = event.target as HTMLInputElement;
    let digits = input.value.replace(/\D/g, '').replace(/^0+/, '');

    if (this.formData.selectedIso === 'MY') {
      if (digits.startsWith('60')) {
        digits = digits.slice(2).replace(/^0+/, '');
      }
      if (digits.length > 0 && !/^[13-9]/.test(digits)) {
        digits = digits.slice(1);
      }
      digits = digits.slice(0, 10);
    } else {
      digits = digits.slice(0, 12);
    }

    const formatted = digits
      ? new AsYouType(this.formData.selectedIso).input(digits)
      : '';

    this.formData.contactNumber = formatted;
    input.value = formatted;
  }

  private reformatPhone() {
    const digits = this.formData.contactNumber.replace(/\D/g, '').replace(/^0+/, '');
    this.formData.contactNumber = digits
      ? new AsYouType(this.formData.selectedIso).input(digits)
      : '';
  }

  // --- 1. CARIAN MYLESEN NO. ---
  onMyLesenInputChange() {
    if (!this.myLesenSearchNo.trim()) {
      this.myLesenError.set('');
      this.myLesenMessage.set('');
    }
  }

  async searchMyLesen() {
    const no = this.myLesenSearchNo.trim();
    this.myLesenMessage.set('');
    this.myLesenError.set('');
    this.step1Error.set('');
    this.isCompanyDropdownOpen.set(false);

    if (!no) {
      this.myLesenError.set('Enter your MyLesen No. (e.g. U/06/12750).');
      return;
    }

    this.myLesenBusy.set(true);
    try {
      const record = await this.auth.lookupMyLesen(no);
      this.populateCompanyFields(this.fromMyLesen(record));
      this.linkedMyLesenNo = record.myLesenId || no;
      this.hasMyLesenLinked.set(true);
      this.myLesenAddress.set(record.fullAddress ?? '');
      const missing = !record.postcode || !record.city || !this.formData.state;
      this.myLesenMessage.set(
        `Company details filled from MyLesen (${this.linkedMyLesenNo}). ` +
          (missing ? 'Some address fields could not be read: please complete and check them below.' : 'Please check the address below.')
      );
    } catch (e) {
      this.linkedMyLesenNo = null;
      this.hasMyLesenLinked.set(false);
      this.myLesenAddress.set('');
      this.myLesenError.set(this.myLesenProblemMessage(e as ApiProblem));
    } finally {
      this.myLesenBusy.set(false);
    }
  }

  private myLesenProblemMessage(problem: ApiProblem): string {
    switch (problem.code) {
      case 'mylesen_not_found':
        return 'No company details found for this MyLesen No. Please enter your company details manually below.';
      case 'mylesen_unavailable':
        return 'MyLesen is not available right now. Please enter your company details manually below.';
    }
    if (problem.status === 429) {
      return 'Too many searches. Please wait a minute and try again, or enter your company details manually below.';
    }
    return problemMessage(problem, 'The MyLesen search failed. Please enter your company details manually below.');
  }

  /** Maps a MyLesen record onto the form, matching the state to the dropdown (empty if no match). */
  private fromMyLesen(record: MyLesenRecord): CompanyRecord {
    const countryIso = (record.countryIso || 'MY').toUpperCase();
    const wanted = (record.state ?? '').trim().toLowerCase();
    const states = State.getStatesOfCountry(countryIso);
    const match = wanted
      ? states.find((st) => st.name.toLowerCase() === (STATE_ALIASES[wanted] ?? wanted))
      : undefined;
    return {
      myLesenNo: record.myLesenId,
      company: record.company,
      addressLine1: record.addressLine1,
      addressLine2: record.addressLine2 ?? '',
      postcode: record.postcode ?? '',
      city: record.city ?? '',
      state: match?.name ?? (states.length === 0 ? record.state ?? '' : ''),
      countryIso
    };
  }

  clearMyLesen() {
    this.linkedMyLesenNo = null;
    this.myLesenAddress.set('');
    this.hasMyLesenLinked.set(false);
    this.myLesenSearchNo = '';
    this.myLesenMessage.set('');
    this.myLesenError.set('');
    this.resetCompanyFields();
  }

  // --- 2. AUTOCOMPLETE COMPANY / ORGANIZATION ---
  onCompanyFocus() {
    if (!this.hasMyLesenLinked() && this.formData.company.trim().length > 0) {
      this.companyQuerySignal.set(this.formData.company);
      this.isCompanyDropdownOpen.set(true);
    }
  }

  onCompanyInputChange() {
    // Jika user mula menaip syarikat tanpa MyLesen sah, bersihkan ralat & teks MyLesen tidak sah di atas
    if (!this.hasMyLesenLinked()) {
      this.myLesenSearchNo = '';
      this.myLesenError.set('');
      this.myLesenMessage.set('');
    }
    this.step1Error.set('');
    this.companyQuerySignal.set(this.formData.company);
    this.isCompanyDropdownOpen.set(this.formData.company.trim().length > 0);
  }

  selectCompany(record: CompanyRecord) {
    this.populateCompanyFields(record);
    this.linkedMyLesenNo = null;
    this.hasMyLesenLinked.set(false);
    this.myLesenAddress.set('');
    this.isCompanyDropdownOpen.set(false);
    this.step1Error.set('');
  }

  useAsNewCompany() {
    this.isCompanyDropdownOpen.set(false);
  }

  clearCompanyField() {
    if (this.hasMyLesenLinked()) {
      this.clearMyLesen();
      return;
    }
    this.companyQuerySignal.set('');
    this.isCompanyDropdownOpen.set(false);
    this.resetCompanyFields();
    setTimeout(() => this.companyInput?.nativeElement.focus(), 20);
  }

  private resetCompanyFields() {
    this.formData.company = '';
    this.formData.addressLine1 = '';
    this.formData.addressLine2 = '';
    this.formData.postcode = '';
    this.formData.city = '';
    this.formData.state = '';
  }

  private populateCompanyFields(record: CompanyRecord) {
    const country = this.countryList.find((c: any) => c.iso === record.countryIso.toUpperCase());
    if (country) {
      this.selectCountry(country);
    }
    this.formData.company = record.company;
    this.formData.addressLine1 = record.addressLine1;
    this.formData.addressLine2 = record.addressLine2 ?? '';
    this.formData.postcode = record.postcode;
    this.formData.city = record.city;
    this.formData.state = record.state;
  }

  // --- NAVIGASI STEPPER ---
  nextStep() {
    this.step1Error.set('');
    this.isCompanyDropdownOpen.set(false);
    if (
      !this.formData.company.trim() ||
      !this.formData.addressLine1.trim() ||
      !this.formData.postcode.trim() ||
      !this.formData.city.trim() ||
      !this.formData.state.trim() ||
      !this.formData.country.trim()
    ) {
      this.step1Error.set('Please complete all mandatory company and address fields marked with (*).');
      return;
    }

    if (this.formData.country === 'Malaysia' && !/^\d{5}$/.test(this.formData.postcode.trim())) {
      this.step1Error.set('Please enter a valid 5-digit Malaysian postcode.');
      return;
    }

    this.currentStep.set(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  goToStep(step: 1 | 2) {
    if (step === 1) {
      this.formError.set('');
      this.currentStep.set(1);
    } else {
      this.nextStep();
    }
  }

  async resendVerification() {
    try {
      await this.auth.resendVerification(this.formData.email.trim());
      this.resendNotice.set('A new verification email has been sent if your account still needs verifying.');
    } catch (e) {
      this.resendNotice.set(problemMessage(e as ApiProblem));
    }
  }

  /** ISO code of the selected country (the dial code can differ from it). */
  private countryIso(): string {
    const match = this.countryList.find((c: any) => c.name === this.formData.country);
    return (match?.iso ?? this.formData.selectedIso).toUpperCase();
  }

  onCountryChange() {
    const matched = this.countryList.find((c: any) => c.name === this.formData.country);
    if (matched) {
      const prevIso = this.formData.selectedIso;
      this.formData.selectedIso = matched.iso;
      this.formData.selectedIsoLower = matched.isoLower;
      this.formData.dialCode = matched.code;

      if (prevIso !== matched.iso) {
        this.availableStates = State.getStatesOfCountry(matched.iso);
        this.formData.state = '';
      }
      this.reformatPhone();
    }
  }

  async onSubmit() {
    if (
      !this.formData.firstName.trim() ||
      !this.formData.lastName.trim() ||
      !this.formData.email.trim() ||
      !this.formData.contactNumber.trim() ||
      !this.formData.password ||
      !this.formData.confirmPassword
    ) {
      this.formError.set('Please fill in all mandatory account fields marked with (*).');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(this.formData.email.trim())) {
      this.formError.set('Please enter a valid email address.');
      return;
    }

    const digitsOnly = this.formData.contactNumber.replace(/\D/g, '');
    const fullNumber = `${this.formData.dialCode}${digitsOnly}`;
    if (!isValidPhoneNumber(fullNumber, this.formData.selectedIso) && !isPossiblePhoneNumber(fullNumber, this.formData.selectedIso)) {
      this.formError.set(`Please enter a valid ${this.formData.selectedIso} contact number.`);
      return;
    }

    const passwordError = passwordPolicyError(this.formData.password);
    if (passwordError) {
      this.formError.set(passwordError);
      return;
    }

    if (this.formData.password !== this.formData.confirmPassword) {
      this.formError.set('Passwords do not match. Please re-enter.');
      return;
    }

    this.formError.set('');
    this.busy.set(true);
    try {
      const response = await this.auth.register({
        firstName: this.formData.firstName.trim(),
        lastName: this.formData.lastName.trim(),
        email: this.formData.email.trim(),
        password: this.formData.password,
        countryIso: this.countryIso(),
        dialCode: this.formData.dialCode,
        contactNumber: this.formData.contactNumber.replace(/[^\d -]/g, '').trim(),
        company: this.formData.company.trim(),
        addressLine1: this.formData.addressLine1.trim(),
        addressLine2: this.formData.addressLine2.trim() || null,
        postcode: this.formData.postcode.trim(),
        city: this.formData.city.trim(),
        state: this.formData.state.trim(),
        myLesenId: this.linkedMyLesenNo
      });
      this.verificationEmailSent.set(response.verificationEmailSent);
      this.isSubmitted.set(true);
    } catch (e) {
      const problem = e as ApiProblem;
      if (problem.code === 'email_already_registered') {
        this.formError.set('This email is already registered. Sign in, or use Forgot password if you cannot remember it.');
      } else if (allFieldErrors(problem).length > 0) {
        this.formError.set(allFieldErrors(problem).join(' '));
      } else {
        this.formError.set(problemMessage(problem, 'Registration failed. Please try again.'));
      }
    } finally {
      this.busy.set(false);
    }
  }
}
