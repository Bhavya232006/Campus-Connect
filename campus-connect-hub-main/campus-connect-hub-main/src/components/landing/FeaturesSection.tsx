import { 
  CalendarCheck, 
  FileText, 
  Bell, 
  BarChart2, 
  MessageSquare, 
  Shield,
  Clock,
  Users
} from "lucide-react";

const FeaturesSection = () => {
  const features = [
    {
      icon: CalendarCheck,
      title: "Smart Attendance",
      description: "Digital attendance tracking with real-time updates. Mark, monitor, and analyze attendance patterns effortlessly.",
      color: "bg-primary/10 text-primary",
    },
    {
      icon: FileText,
      title: "Notes Distribution",
      description: "Share study materials, lecture notes, and resources instantly with students. Organized by subject and class.",
      color: "bg-accent/10 text-accent",
    },
    {
      icon: Bell,
      title: "Announcements",
      description: "Campus-wide or targeted notifications for events, deadlines, and important updates. Never miss a beat.",
      color: "bg-warning/10 text-warning",
    },
    {
      icon: BarChart2,
      title: "Exam Results",
      description: "Publish and access exam results securely. Detailed analytics and performance tracking for students.",
      color: "bg-success/10 text-success",
    },
    {
      icon: MessageSquare,
      title: "Communication Hub",
      description: "Direct messaging between students, teachers, and parents. Foster better academic collaboration.",
      color: "bg-primary/10 text-primary",
    },
    {
      icon: Shield,
      title: "Parent Portal",
      description: "Dedicated access for parents to track attendance, grades, and stay informed about their child's progress.",
      color: "bg-accent/10 text-accent",
    },
    {
      icon: Clock,
      title: "Timetable Management",
      description: "Dynamic class schedules with conflict detection. Easy rescheduling and room allocation.",
      color: "bg-warning/10 text-warning",
    },
    {
      icon: Users,
      title: "Role-Based Access",
      description: "Secure portals for students, teachers, admins, and parents. Each role gets relevant features and data.",
      color: "bg-success/10 text-success",
    },
  ];

  return (
    <section id="features" className="pt-0 pb-16 bg-background relative">
      <div className="container mx-auto px-4">
        {/* Section header */}
        <div className="max-w-2xl mx-auto text-center mb-16">
          <span className="inline-block px-4 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium mb-4">
            Features
          </span>
          <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-4">
            Everything Your Campus Needs
          </h2>
          <p className="text-lg text-muted-foreground">
            Comprehensive tools designed to simplify academic and administrative activities, 
            making education more accessible and organized.
          </p>
        </div>

        {/* Features grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feature, index) => (
            <div
              key={feature.title}
              className="group p-6 rounded-2xl bg-card border border-border hover:border-primary/20 hover:shadow-card transition-all duration-300"
              style={{ animationDelay: `${index * 0.05}s` }}
            >
              <div className={`w-12 h-12 rounded-xl ${feature.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                <feature.icon className="w-6 h-6" />
              </div>
              <h3 className="font-display text-lg font-semibold text-foreground mb-2">
                {feature.title}
              </h3>
              <p className="text-muted-foreground text-sm leading-relaxed">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
