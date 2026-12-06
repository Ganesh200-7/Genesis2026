import bcrypt from "bcryptjs";
import { prisma } from "../src/config/prisma";

const TRAINING_CATALOG = [
  {
    name: "Python Programming",
    category: "Core Programming",
    defaultDuration: "6 Weeks (60 Hours)",
    deliveryMode: "Hybrid (On-Campus + Coding Lab)",
    description: "Foundational to intermediate Python programming, scripting, and problem solving.",
    targetBranches: "CSE, IT, ECE, EEE",
  },
  {
    name: "Java Programming",
    category: "Core Programming",
    defaultDuration: "8 Weeks (80 Hours)",
    deliveryMode: "Hybrid (On-Campus + Lab)",
    description: "Core Java, OOP principles, collections, and enterprise readiness.",
    targetBranches: "CSE, IT, ECE",
  },
  {
    name: "Full Stack Development",
    category: "Software Engineering",
    defaultDuration: "12 Weeks (120 Hours)",
    deliveryMode: "Blended Bootcamp",
    description: "End-to-end web engineering with React, Next.js, TypeScript, Express, and PostgreSQL.",
    targetBranches: "CSE, IT",
  },
  {
    name: "Data Structures and Algorithms",
    category: "Coding & Problem Solving",
    defaultDuration: "8 Weeks (80 Hours)",
    deliveryMode: "On-Campus + Online Judge",
    description: "Arrays, trees, graphs, dynamic programming, and product-company coding prep.",
    targetBranches: "CSE, IT, ECE",
  },
  {
    name: "Data Science",
    category: "Analytics & Data",
    defaultDuration: "10 Weeks (100 Hours)",
    deliveryMode: "Hybrid Lab",
    description: "Statistics, EDA, data visualization, and predictive modeling.",
    targetBranches: "CSE, IT, ECE",
  },
  {
    name: "Artificial Intelligence and Machine Learning",
    category: "AI & ML",
    defaultDuration: "10 Weeks (100 Hours)",
    deliveryMode: "Hybrid Lab",
    description: "Supervised/unsupervised ML, neural networks, and applied LLM workflows.",
    targetBranches: "CSE, IT",
  },
  {
    name: "Web Development",
    category: "Software Engineering",
    defaultDuration: "6 Weeks (60 Hours)",
    deliveryMode: "On-Campus Workshop",
    description: "HTML5, CSS3, Tailwind CSS, JavaScript, and responsive UI engineering.",
    targetBranches: "CSE, IT, ECE, EEE",
  },
  {
    name: "SQL and Database Management",
    category: "Data & Backend",
    defaultDuration: "4 Weeks (40 Hours)",
    deliveryMode: "Online + Hands-on Lab",
    description: "Relational schema design, complex SQL queries, indexing, and transactions.",
    targetBranches: "CSE, IT, ECE",
  },
  {
    name: "Aptitude Training",
    category: "Placement Readiness",
    defaultDuration: "4 Weeks (40 Hours)",
    deliveryMode: "On-Campus Classroom",
    description: "Quantitative aptitude, logical reasoning, and verbal ability for campus drives.",
    targetBranches: "All Branches",
  },
  {
    name: "Communication Skills",
    category: "Soft Skills",
    defaultDuration: "3 Weeks (30 Hours)",
    deliveryMode: "On-Campus Interactive",
    description: "Business communication, group discussions, and presentation confidence.",
    targetBranches: "All Branches",
  },
  {
    name: "Interview Preparation",
    category: "Placement Readiness",
    defaultDuration: "4 Weeks (40 Hours)",
    deliveryMode: "Mock Interviews + Coaching",
    description: "Technical & HR mock interviews, resume reviews, and company-specific drills.",
    targetBranches: "All Branches",
  },
];

export const MVP_COLLEGES = [
  {
    name: "G. Pullaiah College of Engineering & Technology (GPCET)",
    collegeCode: "1-44642798878",
    collegeType: "Private Autonomous Engineering",
    affiliation: "JNTUA Anantapur",
    website: "http://www.gpcet.ac.in",
    city: "Kurnool",
    district: "Kurnool",
    state: "Andhra Pradesh",
    address: "Nandikotkur Road, Venkayapalle, Kurnool, Andhra Pradesh",
    studentStrengthEstimate: "2,538–2,800",
    sourceUrl: "http://www.gpcet.ac.in",
    verificationStatus: "Verified",
    isDemo: false,
    notes: "Initial MVP college. Placement metrics verified from G. Pullaiah College of Engineering Placement Report.pdf.",
    branches: ["CSE", "ECE", "EEE", "MECH", "CIVIL"],
    contacts: [
      {
        contactType: "Placement Officer",
        email: "placementofficer@gpcet.ac.in",
        phone: "+91 92814 74848",
        officePhone: "08518-285088",
        sourceUrl: "https://www.gpcet.ac.in/contact-us/",
        verificationStatus: "Verified",
      },
    ],
  },
  {
    name: "G. Pulla Reddy Engineering College (GPREC)",
    collegeCode: "1-44642318080",
    collegeType: "Private Autonomous Engineering",
    affiliation: "JNTUA Anantapur",
    website: "https://www.gprec.ac.in",
    city: "Kurnool",
    district: "Kurnool",
    state: "Andhra Pradesh",
    address: "Nandyal Road, Kurnool, Andhra Pradesh",
    studentStrengthEstimate: "4,024–4,869",
    sourceUrl: "https://www.gprec.ac.in",
    verificationStatus: "Verified",
    isDemo: false,
    notes: "Initial MVP college. Placement metrics verified from G. Pulla Reddy Engineering College Placement Report.pdf.",
    branches: ["CSE", "ECE", "EEE", "MECH", "CIVIL"],
    contacts: [
      {
        contactType: "Placement Officer",
        email: "tpo@gprec.ac.in",
        phone: "+91 98496 62159",
        officePhone: "08518-271054",
        sourceUrl: "https://www.gprec.ac.in/training-placements/contact-us/",
        verificationStatus: "Verified",
      },
    ],
  },
  {
    name: "Ashoka Women's Engineering College",
    collegeCode: "1-44642907379",
    collegeType: "Private Women's Engineering",
    affiliation: "JNTUA Anantapur",
    website: "https://www.ashokacollege.in",
    city: "Kurnool",
    district: "Kurnool",
    state: "Andhra Pradesh",
    address: "Dupadu, NH-44, Kurnool, Andhra Pradesh",
    studentStrengthEstimate: "1,985–2,080",
    sourceUrl: "https://www.ashokacollege.in",
    verificationStatus: "Verified",
    isDemo: false,
    notes: "Initial MVP college. Placement statistics are Verification Pending.",
    branches: ["CSE", "ECE", "EEE", "CIVIL"],
    contacts: [
      {
        contactType: "Placement Officer",
        email: "placements@ashokacollege.in",
        phone: "+91 80083 63232",
        alternatePhone: "+91 76800 76604",
        sourceUrl: "https://www.ashokacollege.in/contact-us/",
        verificationStatus: "Verified",
      },
    ],
  },
  {
    name: "Rajeev Gandhi Memorial College of Engineering & Technology (RGM)",
    collegeCode: "1-44643380014",
    collegeType: "Private Autonomous Engineering",
    affiliation: "JNTUA Anantapur",
    website: "http://www.rgitnandyal.com",
    city: "Nandyal",
    district: "Nandyal",
    state: "Andhra Pradesh",
    address: "NH-40, Nerawada Cross Roads, Nandyal, Andhra Pradesh",
    studentStrengthEstimate: "4,931",
    sourceUrl: "http://www.rgitnandyal.com",
    verificationStatus: "Verified",
    isDemo: false,
    notes: "Initial MVP college. Placement statistics are Verification Pending.",
    branches: ["CSE", "ECE", "EEE", "MECH", "CIVIL"],
    contacts: [
      {
        contactType: "Principal",
        email: "principal.9@jntua.ac.in",
        alternateEmail: "principal@rgmcet.edu.in",
        phone: "+91 85142 75203",
        alternatePhone: "9866308422, 9866308423",
        sourceUrl: "https://www.rgmcet.edu.in/contact",
        verificationStatus: "Verified",
      },
    ],
  },
  {
    name: "Dr. K. V. Subba Reddy Institute of Technology",
    collegeCode: "1-44643110587",
    collegeType: "Private Engineering",
    affiliation: "JNTUA Anantapur",
    website: "http://www.drkvsrit.in",
    city: "Kurnool",
    district: "Kurnool",
    state: "Andhra Pradesh",
    address: "Dupadu, NH-44, Kurnool, Andhra Pradesh",
    studentStrengthEstimate: "2,736–3,400",
    sourceUrl: "http://www.drkvsrit.in",
    verificationStatus: "Verified",
    isDemo: false,
    notes: "Initial MVP college. Placement metrics verified from Dr. K.V. Subba Reddy Institute of Technology Placement Report.pdf.",
    branches: ["CSE", "ECE", "EEE", "MECH", "CIVIL"],
    contacts: [
      {
        contactType: "Placement Officer",
        email: "kvsr.placements@gmail.com",
        phone: "+91 76600 03345",
        alternatePhone: null,
        officePhone: null,
        sourceUrl: "https://www.drkvsrit.ac.in/contact/index.html",
        verificationStatus: "Verified",
      },
    ],
  },
];

export async function seedDatabase(): Promise<void> {
  const now = new Date();

  const userCount = await prisma.user.count();
  if (userCount === 0) {
    const adminHash = await bcrypt.hash("Admin@123", 10);
    const analystHash = await bcrypt.hash("Analyst@123", 10);
    await prisma.user.createMany({
      data: [
        {
          email: "admin@campusintelligence.in",
          fullName: "Campus Admin",
          hashedPassword: adminHash,
          role: "admin",
        },
        {
          email: "analyst@campusintelligence.in",
          fullName: "Partnership Analyst",
          hashedPassword: analystHash,
          role: "analyst",
        },
      ],
    });
  }

  const programCount = await prisma.trainingProgram.count();
  if (programCount === 0) {
    await prisma.trainingProgram.createMany({ data: TRAINING_CATALOG });
  }

  const collegeCount = await prisma.college.count();
  if (collegeCount === 0) {
    for (const c of MVP_COLLEGES) {
      const { branches, contacts, ...collegeData } = c;
      await prisma.college.create({
        data: {
          ...collegeData,
          retrievedAt: now,
          lastVerifiedDate: now,
          departments: {
            create: branches.map((b) => ({
              departmentName: b,
              intakeOrStrength: null,
              sourceUrl: collegeData.sourceUrl,
              retrievedAt: now,
              verificationStatus: "Verification Pending",
            })),
          },
          contacts: {
            create: contacts.map((ct) => ({
              ...ct,
              retrievedAt: now,
            })),
          },
          dataSources: {
            create: {
              fieldName: "Official Website & Location",
              fieldValue: `${collegeData.website} (${collegeData.city}, ${collegeData.state})`,
              sourceName: "Official College Website",
              sourceUrl: collegeData.sourceUrl,
              retrievedAt: now,
              verificationStatus: "Verified",
            },
          },
          crmRecords: {
            create: {
              stage: "Research Completed",
              assignedOwner: "Partnership Analyst",
              notes: "Initial MVP prospect. Placement metrics pending verification.",
              interactionHistory: JSON.stringify([]),
            },
          },
        },
      });
    }
  }

  const drkvsrit = await prisma.college.findFirst({
    where: { name: { contains: "Subba Reddy" } },
  });

  if (drkvsrit) {
    await prisma.collegeContact.deleteMany({
      where: { collegeId: drkvsrit.id, contactType: "Principal" },
    });

    const placementContact = await prisma.collegeContact.findFirst({
      where: { collegeId: drkvsrit.id, contactType: "Placement Officer" },
    });

    const placementContactData = {
      contactType: "Placement Officer",
      email: "kvsr.placements@gmail.com",
      phone: "+91 76600 03345",
      alternatePhone: null,
      officePhone: null,
      sourceUrl: "https://www.drkvsrit.ac.in/contact/index.html",
      verificationStatus: "Verified",
      retrievedAt: now,
    };

    if (placementContact) {
      await prisma.collegeContact.update({
        where: { id: placementContact.id },
        data: placementContactData,
      });
    } else {
      await prisma.collegeContact.create({
        data: { ...placementContactData, collegeId: drkvsrit.id },
      });
    }
  }

  for (const { name, studentStrengthEstimate } of MVP_COLLEGES) {
    await prisma.college.updateMany({
      where: { name },
      data: { studentStrengthEstimate },
    });
  }
}

if (!process.env.VERCEL && typeof require !== "undefined" && require.main === module) {
  seedDatabase()
    .then(() => {
      console.log("Database seeded successfully.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed error:", err);
      process.exit(1);
    });
}
